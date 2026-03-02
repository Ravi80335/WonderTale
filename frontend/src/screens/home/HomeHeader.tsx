// screens/home/HomeHeader.tsx — greeting only (buttons live in input bar + constellation)

import { motion } from "framer-motion";

interface HomeHeaderProps {
  greeting: { main: string; sub: string };
  name: string;
}

export default function HomeHeader({ greeting, name }: HomeHeaderProps) {
  // Split greeting.main around the child's name so we can color the name separately.
  const parts = name ? greeting.main.split(name) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      style={{
        padding: "calc(24px + env(safe-area-inset-top)) 20px 18px",
      }}
    >
      <h1
        style={{
          fontFamily: "var(--wt-font-display)",
          fontSize: 24,
          fontWeight: 700,
          color: "var(--wt-text-primary)",
          lineHeight: 1.2,
          animation: "wt-breathe-opacity 5s ease-in-out infinite",
        }}
      >
        {parts && parts.length === 2 ? (
          <>
            {parts[0]}
            <span
              style={{
                background: "linear-gradient(90deg, var(--wt-accent-amber) 0%, #ffe29a 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              {name}
            </span>
            {parts[1]}
          </>
        ) : (
          greeting.main
        )}
      </h1>
      <p
        style={{
          fontFamily: "var(--wt-font-primary)",
          fontSize: 13,
          color: "var(--wt-text-muted)",
          marginTop: 4,
          lineHeight: 1.4,
        }}
      >
        {greeting.sub}
      </p>
    </motion.div>
  );
}
