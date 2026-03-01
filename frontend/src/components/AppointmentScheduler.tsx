"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { CalendarGrid } from "./CalendarGrid";
import { RepresentativeMatch } from "./RepresentativeMatch";
import { X, Clock } from "lucide-react";

interface AppointmentSchedulerProps {
  userEmail: string;
  onClose: () => void;
}

type AppointmentType = "biometrics" | "interview" | "infopass";

const MOCK_SLOTS = ["9:00 AM", "10:30 AM", "11:00 AM", "1:00 PM", "2:30 PM", "3:00 PM"];

export function AppointmentScheduler({ userEmail, onClose }: AppointmentSchedulerProps) {
  const { t } = useLanguage();
  const [appointmentType, setAppointmentType] = useState<AppointmentType>("biometrics");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [month, setMonth] = useState(new Date());
  const [confirmed, setConfirmed] = useState(false);

  const appointmentTypes: { id: AppointmentType; label: string }[] = [
    { id: "biometrics", label: t("scheduler.biometrics") },
    { id: "interview", label: t("scheduler.interview") },
    { id: "infopass", label: t("scheduler.infopass") },
  ];

  // Mock: return different slots based on day
  const availableSlots = selectedDate
    ? MOCK_SLOTS.filter((_, i) => (selectedDate.getDate() + i) % 3 !== 0)
    : [];

  const handleConfirm = async () => {
    if (!selectedDate || !selectedSlot) return;

    try {
      await fetch("/api/agent/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userEmail,
          appointmentType,
          date: selectedDate.toISOString(),
          time: selectedSlot,
        }),
      });
    } catch {
      // Agent service may not be running
    }

    setConfirmed(true);
  };

  const handleChangeMonth = (delta: number) => {
    setMonth((prev) => {
      const next = new Date(prev);
      next.setMonth(next.getMonth() + delta);
      return next;
    });
  };

  if (confirmed) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-gray-900">{t("scheduler.title")}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="text-center py-8">
          <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
            <Clock className="h-6 w-6 text-green-600" />
          </div>
          <p className="text-sm font-medium text-gray-900 mb-1">Appointment Noted</p>
          <p className="text-xs text-gray-500">
            {appointmentTypes.find((a) => a.id === appointmentType)?.label} on{" "}
            {selectedDate?.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at {selectedSlot}
          </p>
          <p className="text-xs text-amber-700 mt-3">{t("scheduler.disclaimer")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-900">{t("scheduler.title")}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Type + Calendar */}
        <div className="space-y-4">
          {/* Appointment Type */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">
              {t("scheduler.selectType")}
            </label>
            <div className="flex gap-2">
              {appointmentTypes.map((type) => (
                <button
                  key={type.id}
                  onClick={() => setAppointmentType(type.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    appointmentType === type.id
                      ? "border-blue-500 bg-blue-50 text-blue-700"
                      : "border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          {/* Calendar */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">
              {t("scheduler.selectDate")}
            </label>
            <CalendarGrid
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              month={month}
              onChangeMonth={handleChangeMonth}
            />
          </div>
        </div>

        {/* Right: Slots + Rep Match */}
        <div className="space-y-4">
          {/* Time Slots */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">
              {t("scheduler.availableSlots")}
            </label>
            {selectedDate ? (
              availableSlots.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {availableSlots.map((slot) => (
                    <button
                      key={slot}
                      onClick={() => setSelectedSlot(slot)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        selectedSlot === slot
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-500">{t("scheduler.noSlots")}</p>
              )
            ) : (
              <p className="text-xs text-gray-400">Select a date first</p>
            )}
          </div>

          {/* Representative Match */}
          <RepresentativeMatch caseType="H-1B" />

          {/* Confirm */}
          {selectedDate && selectedSlot && (
            <button
              onClick={handleConfirm}
              className="w-full rounded-lg bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              {t("scheduler.confirm")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
