import type { CSSProperties, ReactNode } from "react";
import styles from "./landing.module.css";

type WorldProps = {
  /** Scene key the engine looks up: map, agents, chain or glass. */
  name: "map" | "agents" | "chain" | "glass";
  /** Scroll length of the world in viewport heights. */
  len: number;
  stageClassName?: string;
  children?: ReactNode;
};

/** A pinned full-screen world: a tall section whose sticky stage holds the scene, labels and overlay. */
export function World({ name, len, stageClassName, children }: WorldProps) {
  return (
    <section
      className={styles.world}
      data-world={name}
      style={{ "--len": `${len}vh` } as CSSProperties}
    >
      <div
        className={
          stageClassName ? `${styles.stage} ${stageClassName}` : styles.stage
        }
        data-role="stage"
      >
        <div className={styles.gl} data-role="gl" />
        <div className={styles.labels} data-role="labels" />
        {children}
        <div className={styles.iring} data-role="ring" />
      </div>
    </section>
  );
}
