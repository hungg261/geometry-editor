import Popover from "./Popover";
import { EXAMPLES } from "./examples";
import { PILL_OFF } from "./styles";

interface Props {
  onExample: (text: string) => void;
}

/* NOTE: the "Init" button at the top of the input column: a menu of small
 * sample inputs (a dialog with live previews comes later) */
function InitMenu({ onExample }: Props) {
  return (
    <Popover label="Init" ariaLabel="Init: load a sample" buttonClass={PILL_OFF} panelClass="p-1 w-56">
      {(close) => (
        <ul className="flex flex-col gap-1 text-sm">
          {EXAMPLES.map((ex) => (
            <li key={ex.name}>
              <button
                className="w-full text-left px-2 py-1 rounded-md hover:bg-tab-hover whitespace-nowrap"
                onClick={() => {
                  onExample(ex.text);
                  close();
                }}
              >
                {ex.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}

export default InitMenu;
