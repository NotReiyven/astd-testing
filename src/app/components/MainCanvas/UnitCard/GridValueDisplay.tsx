import { GridUnit, MasterUnit } from "../../../../types";
import { getTier } from "../../../../data";
import { JargonWrap } from "../../shared/Formatters";

export function GridValueDisplay({ unit }: { unit: GridUnit }) {
  if (getTier(unit as MasterUnit) === "Untiered") {
    return (
      <span className="text-[14px] md:text-[20px] font-black tracking-tighter truncate text-muted-foreground font-mono block w-full">
        N/A
      </span>
    );
  }

  if (
    unit.value === "owner" ||
    unit.valueDisplay === "Owner's Choice" ||
    unit.valueDisplay === "O/C"
  ) {
    return (
      <span className="text-[13px] md:text-[17px] tracking-normal truncate block w-full">
        <JargonWrap
          title="Owner's Choice (O/C)"
          tip="This unit is so rare the owner dictates the price. Value depends entirely on what they want."
        >
          <span className="bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent font-black italic tracking-tight">
            Owner's Choice
          </span>
        </JargonWrap>
      </span>
    );
  }

  if (
    unit.valueDisplay &&
    unit.valueDisplay !== "N/A" &&
    !unit.valueDisplay.toLowerCase().startsWith("obtained")
  ) {
    return (
      <span className="text-[14px] md:text-[21px] font-black tracking-tight truncate text-foreground font-mono block w-full leading-none py-0.5">
        {unit.valueDisplay}
      </span>
    );
  }

  const displayNum =
    typeof unit.value === "number" && (unit.value > 0 || (unit.value === 0 && unit.valueDisplay !== "N/A"))
      ? unit.value
      : typeof unit.valueMin === "number" && unit.valueMin > 0
      ? unit.valueMin
      : null;

  if (displayNum !== null) {
    return (
      <span className="text-[16px] md:text-[21px] font-black tracking-tight tabular-nums text-foreground font-mono block w-full truncate leading-none py-0.5">
        {displayNum.toLocaleString()}
      </span>
    );
  }

  return (
    <span className="text-[14px] font-bold text-muted-foreground font-mono block w-full">
      N/A
    </span>
  );
}
