import { priorityLabel, type Priority } from "@/lib/wishes";

const STAR = "M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z";

/** La priorité d'une envie en étoiles : trois pleines pour « Très envie ». */
export function Stars({ priority, size = 16 }: { priority: Priority; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={priorityLabel(priority)} title={priorityLabel(priority)}>
      {[1, 2, 3].map((n) => (
        <svg key={n} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            d={STAR}
            fill={n <= priority ? "var(--sun)" : "none"}
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  );
}
