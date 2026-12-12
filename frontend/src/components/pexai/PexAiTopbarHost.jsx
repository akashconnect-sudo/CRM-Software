import { useState } from 'react';
import { useLayout } from '../../context/LayoutContext';
import { useAuth } from '../../context/AuthContext';
import { userCanAccessAI } from '../../utils/planAccess';
import PexAiOrb from './PexAiOrb';
import PexAiUnlockModal from './PexAiUnlockModal';

/**
 * Topbar Pex AI entry only.
 * Entitled → opens right dock via LayoutContext.
 * Locked → unlock popup.
 */
export default function PexAiTopbarHost() {
  const { user } = useAuth();
  const { pexAiOpen, closePexAi, togglePexAi } = useLayout();
  const entitled = userCanAccessAI(user) || Boolean(user?.aiEntitled);
  const [unlockOpen, setUnlockOpen] = useState(false);

  const onOrbClick = () => {
    if (entitled) {
      setUnlockOpen(false);
      togglePexAi();
      return;
    }
    closePexAi();
    setUnlockOpen(true);
  };

  return (
    <>
      <PexAiOrb
        locked={!entitled}
        active={pexAiOpen || unlockOpen}
        onClick={onOrbClick}
      />
      <PexAiUnlockModal open={unlockOpen} onClose={() => setUnlockOpen(false)} />
    </>
  );
}
