type CountUpProps = {
  value: number;
  suffix?: string;
};

/** A number that counts up from 0 when it is inside a playing Entrance. */
export function CountUp({ value, suffix = "" }: CountUpProps) {
  return (
    <span
      className="count-up"
      style={
        { "--to": value, "--suffix": `"${suffix}"` } as React.CSSProperties
      }
    >
      <span>
        {value}
        {suffix}
      </span>
    </span>
  );
}
