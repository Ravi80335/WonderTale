// screens/ParentGate.tsx — Math problem gate to Parent Dashboard

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';

interface ParentGateProps {
  onPass: () => void;
  onBack: () => void;
}

function randomMath(): { question: string; answer: number } {
  const a = Math.floor(Math.random() * 10) + 2;
  const b = Math.floor(Math.random() * 10) + 2;
  return { question: `${a} × ${b} = ?`, answer: a * b };
}

export default function ParentGate({ onPass, onBack }: ParentGateProps) {
  const { setScreen } = useApp();
  void setScreen;
  const [{ question, answer }] = useState(randomMath);
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);

  const submit = () => {
    if (Number(input) === answer) {
      onPass();
    } else {
      setError(true);
      setInput('');
      setTimeout(() => setError(false), 1500);
    }
  };

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        height: '55%',
        background: 'var(--wt-bg-secondary)',
        borderRadius: 'var(--wt-radius-xl) var(--wt-radius-xl) 0 0',
        padding: 32,
        display: 'flex', flexDirection: 'column', gap: 24,
        alignItems: 'center', justifyContent: 'center',
        zIndex: 'var(--wt-z-system)',
        boxShadow: '0 -4px 32px rgba(0,0,0,0.5)',
      }}
    >
      <div style={{ position: 'absolute', top: 12, width: 40, height: 4, borderRadius: 2, background: 'rgba(255,248,240,0.15)' }} />

      <div style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 14, color: 'var(--wt-text-muted)', fontWeight: 500 }}>
        Parent access
      </div>

      <div style={{
        fontFamily: 'var(--wt-font-display)', fontSize: 32, fontWeight: 700,
        color: 'var(--wt-text-primary)', textAlign: 'center',
      }}>
        {question}
      </div>

      <input
        type="number"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="Answer"
        autoFocus
        style={{
          width: '100%', maxWidth: 200, height: 56,
          background: error ? 'rgba(232,93,93,0.15)' : 'var(--wt-bg-surface)',
          border: `2px solid ${error ? 'var(--wt-error)' : 'rgba(255,248,240,0.1)'}`,
          borderRadius: 'var(--wt-radius-md)',
          color: 'var(--wt-text-primary)',
          fontFamily: 'var(--wt-font-primary)',
          fontSize: 24, textAlign: 'center',
          outline: 'none',
          transition: 'border-color 200ms, background 200ms',
        }}
      />

      <div style={{ display: 'flex', gap: 12, width: '100%' }}>
        <button
          onClick={onBack}
          style={{
            flex: 1, height: 52,
            background: 'var(--wt-bg-surface)',
            color: 'var(--wt-text-muted)',
            fontFamily: 'var(--wt-font-primary)', fontSize: 15,
            borderRadius: 'var(--wt-radius-md)',
            border: '1px solid rgba(255,248,240,0.08)', cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          onClick={submit}
          style={{
            flex: 1, height: 52,
            background: 'var(--wt-bg-surface)',
            color: 'var(--wt-text-primary)',
            fontFamily: 'var(--wt-font-primary)', fontSize: 15, fontWeight: 600,
            borderRadius: 'var(--wt-radius-md)',
            border: '1px solid rgba(255,248,240,0.15)', cursor: 'pointer',
          }}
        >
          Enter
        </button>
      </div>
    </motion.div>
  );
}
