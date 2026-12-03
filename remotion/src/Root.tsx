import React from 'react';
import {Composition} from 'remotion';
import {KomandroMotion, FPS, DURATION_SEC} from './KomandroMotion';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="KomandroMotion"
      component={KomandroMotion}
      durationInFrames={FPS * DURATION_SEC}
      fps={FPS}
      width={1280}
      height={720}
    />
  );
};
