import {
  type ButtonHTMLAttributes,
  createContext,
  type HTMLAttributes,
  type ReactNode,
  use,
  useCallback,
} from "react";
import type { Theatre } from "../scenes/Theatre";
import { sound } from "../sound";
import { icons } from "./icons";

export const TheatreContext = createContext<Theatre | null>(null);
export function useTheatre() {
  const theatre = use(TheatreContext);
  if (!theatre) throw new Error("No theatre");
  return theatre;
}

/** Something that lives at a place in the picture. The scene moves it. */
export function Pin({
  name,
  children,
  className = "",
  ...rest
}: { name: string } & HTMLAttributes<HTMLDivElement>) {
  const theatre = useTheatre();
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;
      element.style.visibility = "hidden";
      theatre.pins.set(name, element);
      return () => {
        if (theatre.pins.get(name) === element) theatre.pins.delete(name);
      };
    },
    [name, theatre],
  );
  return (
    <div ref={ref} className={`pin ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function Button({
  kind = "plain",
  hint,
  children,
  className = "",
  ...rest
}: {
  kind?: "plain" | "go" | "warm" | "quiet";
  hint?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`btn btn-${kind} ${className}`}
      onPointerEnter={() => !rest.disabled && sound.tick()}
      {...rest}
    >
      <span className="btn-face">
        {children}
        {hint && (
          <span className="btn-key" aria-hidden="true">
            {hint}
          </span>
        )}
      </span>
    </button>
  );
}

export function Icon({
  name,
  size,
  className = "",
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <img
      alt=""
      className={`icon ${className}`}
      src={icons[name]}
      style={size ? { width: `calc(var(--px) * ${size})` } : undefined}
      draggable={false}
    />
  );
}

export function Panel({
  children,
  className = "",
  ...rest
}: { children: ReactNode } & HTMLAttributes<HTMLElement>) {
  return (
    <section className={`panel ${className}`} {...rest}>
      {children}
    </section>
  );
}

export function Choice<Value extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
  label = String,
}: {
  legend: string;
  name: string;
  options: readonly Value[];
  value: Value;
  onChange: (value: Value) => void;
  label?: (value: Value) => string;
}) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div className="choice-row">
        {options.map((option) => (
          <label key={option} className="punch" data-on={option === value}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              onChange={() => {
                onChange(option);
                sound.punch();
              }}
            />
            <span>{label(option)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
