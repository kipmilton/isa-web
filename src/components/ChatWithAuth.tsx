import { useState } from 'react';
import Chat from '@/pages/Chat';
import AuthDialog from '@/components/auth/AuthDialog';

const ChatWithAuth = () => {
  const [showAuth, setShowAuth] = useState(false);

  return (
    <>
      <Chat />
      <AuthDialog open={showAuth} onOpenChange={setShowAuth} />
    </>
  );
};

export default ChatWithAuth;
