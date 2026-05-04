type Props = {
  size?: number;
  label?: string;
  className?: string;
};

const Spinner = ({ size = 24, label, className }: Props) => (
  <div className={`spinner${className ? ` ${className}` : ""}`}>
    <span
      className="spinner__circle"
      style={{ width: size, height: size }}
      role="status"
      aria-label={label ?? "Loading"}
    />
    {label && <span className="spinner__label">{label}</span>}
  </div>
);

export const PageSpinner = () => <Spinner size={28} className="spinner--page" />;

export const InlineSpinner = ({ size = 16 }: { size?: number }) => (
  <span
    className="spinner__circle"
    style={{ width: size, height: size }}
    role="status"
    aria-label="Loading"
  />
);

export default Spinner;
