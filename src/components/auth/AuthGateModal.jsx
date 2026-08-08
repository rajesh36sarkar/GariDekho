import Modal from '@/components/ui/Modal';
import LoginPopupContent from '@/components/auth/LoginPopupContent';
import { useAuthGate } from '@/context/AuthGateContext';

// Mounted once in _app.jsx, driven entirely by AuthGateContext — nothing
// else needs to render a Modal itself for this; any component just
// calls useAuthGate().requireAuth(callback).
export default function AuthGateModal() {
  const { isOpen, closeGate, handleAuthenticated } = useAuthGate();
  return (
    <Modal isOpen={isOpen} onClose={closeGate}>
      <LoginPopupContent onSuccess={handleAuthenticated} />
    </Modal>
  );
}
