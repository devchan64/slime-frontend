type GameOptionSwitchProps = {
  label: string;
  checked: boolean;
  disabled?: boolean;
  title?: string;
  onToggle: () => void;
};

export function GameOptionSwitch({label, checked, disabled, title, onToggle}: GameOptionSwitchProps) {
  return <button type="button" class="game-switch" role="switch" aria-checked={checked}
    disabled={disabled} title={title} onClick={onToggle}>
    {label}
    <span class="game-switch-track" aria-hidden="true"/>
  </button>;
}
