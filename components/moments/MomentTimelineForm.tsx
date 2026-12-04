"use client";

import { momentTimeInputValue } from "@/lib/protection/momentsAdapter";

export default function MomentTimelineForm({
  momentTime,
  setMomentTime,
  eras,
  selectedEras,
  setSelectedEras,
  relationshipsDisabled = false,
}: {
  momentTime: string | null;
  setMomentTime: (value: string, badInput?: boolean) => void;
  eras?: { id: string; name: string }[];
  selectedEras: string[];
  setSelectedEras: (value: string[]) => void;
  relationshipsDisabled?: boolean;
}) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Timeline</h2>
 
      <div>
        <label className="block mb-1">Time</label>
        <input
          type="datetime-local"
          className="border p-2 w-full"
          value={momentTimeInputValue(momentTime)}
          onChange={(e) => {
            setMomentTime(e.target.value, e.target.validity.badInput);
          }}
        />
      </div>

      <fieldset disabled={relationshipsDisabled}>
        <h3 className="font-medium mb-2">Eras</h3>
        <div className="space-y-2">
          {(eras ?? []).map((era: { id: string; name: string }) => (
            <label key={era.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedEras.includes(era.id)}
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedEras([...selectedEras, era.id]);
                  } else {
                    setSelectedEras(
                      selectedEras.filter((id: string) => id !== era.id)
                    );
                  }
                }}
              />
              {era.name}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
