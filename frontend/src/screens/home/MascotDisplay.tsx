// screens/home/MascotDisplay.tsx
//
// React.memo isolates this from suggestion carousel re-renders.
// The Lottie player only remounts when `anim` actually changes —
// not when suggIdx or any other HomeScreen state updates.

import React from 'react';
import LottiePlayer from '../../components/LottiePlayer';
import type { MascotAnim } from './types';

import mascotIdleUrl           from '../../assets/lottie/mascot_idle.lottie?url';
import mascotJoyUrl            from '../../assets/lottie/mascot_joy.lottie?url';
import mascotIdleLookAroundUrl from '../../assets/lottie/mascot_idle_look_around.lottie?url';

interface MascotDisplayProps {
  anim: MascotAnim;
  onLookaroundComplete: () => void;
  onJoyComplete: () => void;
}

const MascotDisplay = React.memo(function MascotDisplay({
  anim,
  onLookaroundComplete,
  onJoyComplete,
}: MascotDisplayProps) {
  return (
    <div
      style={{
        height: 148,
        flexShrink: 0,
        display: 'flex',
        // justifyContent: 'center',
        alignItems: 'flex-end',
        position: 'relative',
        zIndex: 5,
        paddingBottom: 2,
      }}
    >
      {anim === 'idle' && (
        <LottiePlayer
          key="idle"
          src={mascotIdleUrl}
          loop
          autoplay
          style={{ width: 144, height: 144 }}
        />
      )}
      {anim === 'lookaround' && (
        <LottiePlayer
          key="lookaround"
          src={mascotIdleLookAroundUrl}
          loop={false}
          autoplay
          onComplete={onLookaroundComplete}
          style={{ width: 144, height: 144 }}
        />
      )}
      {anim === 'joy' && (
        <LottiePlayer
          key="joy"
          src={mascotJoyUrl}
          loop={false}
          autoplay
          segment={[0, 60]}
          onComplete={onJoyComplete}
          style={{ width: 144, height: 144 }}
        />
      )}
    </div>
  );
});

export default MascotDisplay;
