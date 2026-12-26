import React from 'react';
import { Composition } from 'remotion';
import manifest from './audioManifest.json';
import { Etapa0Video } from './Etapa0Video';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Etapa0Teste"
      component={Etapa0Video}
      durationInFrames={manifest.totalFrames}
      fps={manifest.fps}
      width={1280}
      height={720}
    />
  );
};
