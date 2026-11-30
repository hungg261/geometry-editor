import ModalPortal from "./ModalPortal";
import { SHORTCUTS } from "../state/shortcuts";

interface Props {
  onClose: () => void;
}

/* NOTE: the list of keyboard shortcuts (Ctrl+/) */
function ShortcutsScreen({ onClose }: Props) {
  return (
    <ModalPortal title="Keyboard shortcuts" onClose={onClose}>
      <p className="text-xs">
        Letters work when the cursor is not in a text box. Esc closes this list.
      </p>
      <table className="w-full text-sm">
        <tbody>
          {SHORTCUTS.map((s) => (
            <tr key={s.keys} className="border-b border-dashed border-border last:border-0">
              <th scope="row" className="py-1 pr-3 text-left font-semibold whitespace-nowrap">
                {s.keys}
              </th>
              <td className="py-1">{s.what}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ModalPortal>
  );
}

export default ShortcutsScreen;
