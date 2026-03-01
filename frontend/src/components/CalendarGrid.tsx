"use client";

interface CalendarGridProps {
  selectedDate: Date | null;
  onSelectDate: (date: Date) => void;
  month: Date;
  onChangeMonth: (delta: number) => void;
}

export function CalendarGrid({
  selectedDate,
  onSelectDate,
  month,
  onChangeMonth,
}: CalendarGridProps) {
  const year = month.getFullYear();
  const mo = month.getMonth();
  const firstDay = new Date(year, mo, 1).getDay();
  const daysInMonth = new Date(year, mo + 1, 0).getDate();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const monthName = month.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const days: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let d = 1; d <= daysInMonth; d++) days.push(d);

  const isSelected = (day: number) => {
    if (!selectedDate) return false;
    return (
      selectedDate.getFullYear() === year &&
      selectedDate.getMonth() === mo &&
      selectedDate.getDate() === day
    );
  };

  const isPast = (day: number) => {
    const d = new Date(year, mo, day);
    return d < today;
  };

  // Weekends are unavailable
  const isWeekend = (day: number) => {
    const d = new Date(year, mo, day).getDay();
    return d === 0 || d === 6;
  };

  return (
    <div>
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => onChangeMonth(-1)}
          className="text-gray-400 hover:text-gray-600 p-1"
        >
          &larr;
        </button>
        <span className="text-sm font-medium text-gray-900">{monthName}</span>
        <button
          onClick={() => onChangeMonth(1)}
          className="text-gray-400 hover:text-gray-600 p-1"
        >
          &rarr;
        </button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <div
            key={d}
            className="text-center text-xs font-medium text-gray-500 py-1"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Days */}
      <div className="grid grid-cols-7 gap-1">
        {days.map((day, i) => {
          if (day === null) {
            return <div key={`empty-${i}`} />;
          }

          const disabled = isPast(day) || isWeekend(day);
          const selected = isSelected(day);

          return (
            <button
              key={day}
              disabled={disabled}
              onClick={() => onSelectDate(new Date(year, mo, day))}
              className={`rounded-md py-1.5 text-xs transition-colors ${
                selected
                  ? "bg-blue-600 text-white font-medium"
                  : disabled
                  ? "text-gray-300 cursor-not-allowed"
                  : "text-gray-700 hover:bg-blue-50"
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
