// components/story/StoryIllustrationLayer.tsx
// z1: Full-bleed illustration background with brightness dimming

import { motion } from 'framer-motion';

interface Props {
  illustrationUrl: string | null;
  dimmed: boolean;
}

export default function StoryIllustrationLayer({ illustrationUrl, dimmed }: Props) {
  return (
    <motion.div
      animate={{ filter: `brightness(${dimmed ? 0.65 : 1})` }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: "var(--wt-z-illustration)" as unknown as number,
        background: illustrationUrl ? `url(${illustrationUrl}) center/cover` : "var(--wt-gradient-dusk)",
      }}
    />
  );
}
