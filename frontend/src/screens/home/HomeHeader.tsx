// screens/home/HomeHeader.tsx — greeting only (buttons live in input bar + constellation)

import { motion } from "framer-motion";

interface HomeHeaderProps {
  greeting: { main: string; sub: string };
}

export default function HomeHeader({ greeting }: HomeHeaderProps) {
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
        {greeting.main}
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
