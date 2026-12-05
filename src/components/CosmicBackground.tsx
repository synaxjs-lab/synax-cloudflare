import React from 'react';
interface CosmicBackgroundProps {
 theme?:'celestial'|'cyberpunk'|'twilight'|'aurora';
 activeSide?:'left'|'right'|'both'|null; showPetals?:boolean;
}
// Static background intentionally avoids a full-screen animation loop.
export const CosmicBackground:React.FC<CosmicBackgroundProps> = ({theme='celestial'}) =>
 <div aria-hidden="true" className="sx-background" data-theme={theme}/>;
