"""MongoDB integration - document storage + vector search knowledge base."""

import time
from motor.motor_asyncio import AsyncIOMotorClient
from config import MONGODB_URI, MONGODB_DATABASE


class DocumentStore:
    """
    MongoDB integration for:
    1. User document storage (passport scans, employment letters, etc.)
    2. Immigration law knowledge base with vector search
    3. Form template storage with varying schemas
    4. Filing state persistence (survives server restarts)
    """

    def __init__(self):
        self.client = AsyncIOMotorClient(
            MONGODB_URI,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
        )
        self.db = self.client[MONGODB_DATABASE]
        self.documents = self.db["documents"]
        self.knowledge_base = self.db["knowledge_base"]
        self.form_templates = self.db["form_templates"]
        self.filings = self.db["filings"]

    async def init_indexes(self):
        """Create indexes for efficient queries."""
        await self.documents.create_index([("user_id", 1), ("doc_type", 1)])
        await self.knowledge_base.create_index([("category", 1)])
        await self.form_templates.create_index([("form_type", 1)])
        await self.filings.create_index([("filing_id", 1)], unique=True)
        await self.filings.create_index([("user_email", 1)])

    # --- Filing State Persistence ---

    async def upsert_filing(self, filing_id: str, data: dict) -> None:
        """Create or update a filing document in MongoDB."""
        data["updated_at"] = time.time()
        await self.filings.update_one(
            {"filing_id": filing_id},
            {"$set": data, "$setOnInsert": {"created_at": time.time()}},
            upsert=True,
        )

    async def get_filing(self, filing_id: str) -> dict | None:
        """Get a filing by ID."""
        return await self.filings.find_one({"filing_id": filing_id}, {"_id": 0})

    async def list_user_filings(self, user_email: str) -> list[dict]:
        """List all filings for a user."""
        cursor = self.filings.find({"user_email": user_email}, {"_id": 0}).sort("created_at", -1)
        return await cursor.to_list(length=100)

    async def append_filing_log(self, filing_id: str, entry: dict) -> None:
        """Append a log entry to a filing's log array."""
        await self.filings.update_one(
            {"filing_id": filing_id},
            {"$push": {"logs": entry}, "$set": {"updated_at": time.time()}},
        )

    async def update_filing_status(self, filing_id: str, status: str, **extra: object) -> None:
        """Update the status of a filing."""
        update: dict = {"status": status, "updated_at": time.time()}
        update.update(extra)
        await self.filings.update_one(
            {"filing_id": filing_id},
            {"$set": update},
        )

    async def ping(self) -> str:
        """Ping MongoDB to check connectivity."""
        await self.client.admin.command("ping")
        return "connected"

    # --- User Document Storage ---

    async def store_document(
        self,
        user_id: str,
        doc_type: str,
        filename: str,
        extracted_data: dict,
        raw_content: bytes | None = None,
    ) -> str:
        """Store an uploaded immigration document with extracted data."""
        doc = {
            "user_id": user_id,
            "doc_type": doc_type,
            "filename": filename,
            "extracted_data": extracted_data,
            "has_raw": raw_content is not None,
        }
        result = await self.documents.insert_one(doc)
        return str(result.inserted_id)

    async def get_user_documents(self, user_id: str, doc_type: str | None = None) -> list[dict]:
        """Get all documents for a user, optionally filtered by type."""
        query = {"user_id": user_id}
        if doc_type:
            query["doc_type"] = doc_type
        cursor = self.documents.find(query, {"raw_content": 0})
        return await cursor.to_list(length=100)

    async def get_document(self, doc_id: str) -> dict | None:
        """Get a specific document by ID."""
        from bson import ObjectId
        return await self.documents.find_one({"_id": ObjectId(doc_id)})

    # --- Immigration Knowledge Base (Vector Search / RAG) ---

    async def add_knowledge(self, category: str, title: str, content: str, metadata: dict | None = None):
        """Add immigration law knowledge to the vector search knowledge base."""
        doc = {
            "category": category,
            "title": title,
            "content": content,
            "metadata": metadata or {},
        }
        await self.knowledge_base.insert_one(doc)

    async def search_knowledge(self, query: str, category: str | None = None, limit: int = 5) -> list[dict]:
        """
        Search the immigration knowledge base.
        Uses MongoDB text search (vector search requires Atlas configuration).
        """
        search_filter: dict = {}
        if category:
            search_filter["category"] = category

        # Text search - for Atlas, this would use $vectorSearch
        try:
            await self.knowledge_base.create_index([("content", "text"), ("title", "text")])
            search_filter["$text"] = {"$search": query}
            cursor = self.knowledge_base.find(
                search_filter,
                {"score": {"$meta": "textScore"}},
            ).sort([("score", {"$meta": "textScore"})]).limit(limit)
            return await cursor.to_list(length=limit)
        except Exception:
            # Fallback: simple regex search
            search_filter["content"] = {"$regex": query, "$options": "i"}
            cursor = self.knowledge_base.find(search_filter).limit(limit)
            return await cursor.to_list(length=limit)

    # --- Form Templates ---

    async def get_form_template(self, form_type: str) -> dict | None:
        """Get the template/instructions for a specific immigration form."""
        return await self.form_templates.find_one({"form_type": form_type})

    async def store_form_template(self, form_type: str, fields: list[dict], instructions: str):
        """Store or update a form template."""
        await self.form_templates.update_one(
            {"form_type": form_type},
            {
                "$set": {
                    "form_type": form_type,
                    "fields": fields,
                    "instructions": instructions,
                }
            },
            upsert=True,
        )

    # --- Navigation Pattern Storage (Self-Healing DOM) ---

    async def store_navigation_pattern(
        self, form_type: str, urls: list[str], success: bool, steps: int
    ):
        """Store a successful navigation pattern for a filing type.

        Used to give the agent hints about expected portal flow
        for future filings of the same type.
        """
        nav_collection = self.db["navigation_patterns"]
        await nav_collection.insert_one({
            "form_type": form_type,
            "urls": urls,
            "success": success,
            "steps": steps,
        })

    async def get_navigation_patterns(self, form_type: str, limit: int = 3) -> list[dict]:
        """Retrieve successful navigation patterns for a filing type."""
        nav_collection = self.db["navigation_patterns"]
        cursor = nav_collection.find(
            {"form_type": form_type, "success": True},
            {"_id": 0, "urls": 1, "steps": 1},
        ).sort("steps", 1).limit(limit)
        return await cursor.to_list(length=limit)

    async def seed_knowledge_base(self):
        """Seed the knowledge base with core immigration information."""
        count = await self.knowledge_base.count_documents({})
        if count > 0:
            return  # Already seeded

        knowledge_entries = [
            {
                "category": "H-1B",
                "title": "H-1B Visa Overview",
                "content": "The H-1B visa is a non-immigrant visa that allows US employers to temporarily employ foreign workers in specialty occupations. The position must require a bachelor's degree or equivalent. Annual cap of 65,000 plus 20,000 for advanced degree holders. Filing fee is $460 for I-129 plus additional fees.",
            },
            {
                "category": "H-4",
                "title": "H-4 Dependent Visa Overview",
                "content": "H-4 visa is for dependents (spouse and unmarried children under 21) of H-1B visa holders. H-4 EAD allows certain H-4 spouses to work if the H-1B holder has an approved I-140 or is in H-1B extension beyond 6 years under AC21.",
            },
            {
                "category": "I-130",
                "title": "I-130 Family Petition Overview",
                "content": "Form I-130 Petition for Alien Relative is used by US citizens and permanent residents to establish a family relationship with an eligible relative who wishes to immigrate. Processing times vary by category and service center.",
            },
            {
                "category": "I-485",
                "title": "I-485 Adjustment of Status Overview",
                "content": "Form I-485 is used to apply for lawful permanent resident status (green card) while in the United States. Requires an approved immigrant petition, current priority date, and medical examination.",
            },
            {
                "category": "general",
                "title": "USCIS Filing Tips",
                "content": "Always use black ink. Sign and date every form. Include all required supporting documents. Make copies of everything submitted. Track your case with the USCIS receipt number. Check processing times at egov.uscis.gov.",
            },
            {
                "category": "general",
                "title": "Common Filing Mistakes",
                "content": "Leaving fields blank instead of writing N/A. Using incorrect form edition. Missing signatures. Incorrect filing fees. Not including required photographs. Inconsistent information across forms.",
            },
        ]

        for entry in knowledge_entries:
            await self.add_knowledge(**entry)

    async def close(self):
        self.client.close()
