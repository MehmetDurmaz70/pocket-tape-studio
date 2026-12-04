import React, { useState } from 'react';
import { decodeTapeCode, encodeTapeCode } from '../state/studioReducer';
import type { TapeSnapshot } from '../types/studio';

interface TapeShelfModalProps {
  isOpen: boolean;
  currentTape: TapeSnapshot;
  savedTapes: TapeSnapshot[];
  onClose: () => void;
  onSaveCurrent: () => void;
  onLoadTape: (tape: TapeSnapshot) => void;
  onDeleteTape: (id: string) => void;
}

export const TapeShelfModal: React.FC<TapeShelfModalProps> = ({
  isOpen,
  currentTape,
  savedTapes,
  onClose,
  onSaveCurrent,
  onLoadTape,
  onDeleteTape,
}) => {
  const [importText, setImportText] = useState('');
  const [copyDone, setCopyDone] = useState(false);
  const [importError, setImportError] = useState('');

  if (!isOpen) return null;

  const handleCopyCode = async () => {
    const code = encodeTapeCode(currentTape);
    try {
      await navigator.clipboard.writeText(code);
      setCopyDone(true);
      window.setTimeout(() => setCopyDone(false), 1800);
    } catch {
      setImportText(code);
    }
  };

  const handleImport = () => {
    const decoded = decodeTapeCode(importText);
    if (!decoded) {
      setImportError('Invalid PT-01 tape code.');
      return;
    }
    setImportError('');
    setImportText('');
    onLoadTape(decoded);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="chassis w-full max-w-lg rounded-xl border border-[#bdb6aa] p-5 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#cbc4b8] pb-3">
          <div>
            <h2 className="font-mono-tech text-sm font-semibold tracking-wider text-[#232220]">
              TAPE SHELF & SHARE CODE
            </h2>
            <p className="text-xs text-[#645f57] mt-0.5">
              Saved locally in your browser or shared via compact cassette code.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="hw-btn px-2.5 py-1 rounded bg-[#ded9d0] border border-[#beb7ac] font-mono-tech text-xs font-semibold cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Save current + Copy share code */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onSaveCurrent}
            className="hw-btn flex-1 rounded-md py-2 px-3 bg-[#E24E2A] hover:bg-[#d64521] text-white border border-[#b93a1b] font-mono-tech text-xs font-semibold tracking-wider cursor-pointer"
          >
            SAVE &ldquo;{currentTape.name || 'UNTITLED'}&rdquo;
          </button>
          <button
            type="button"
            onClick={handleCopyCode}
            className="hw-btn rounded-md py-2 px-3 bg-[#2c2b29] hover:bg-[#3a3835] text-[#f0ece5] border border-[#191817] font-mono-tech text-xs font-semibold tracking-wider cursor-pointer"
          >
            {copyDone ? 'COPIED CODE' : 'COPY SHARE CODE'}
          </button>
        </div>

        {/* Saved tapes list */}
        <div className="flex flex-col gap-1.5">
          <span className="silkscreen">LOCAL CASSETTE ARCHIVE ({savedTapes.length})</span>
          <div className="recessed-panel rounded-lg p-2 max-h-44 overflow-y-auto flex flex-col gap-1.5 border border-[#c8c2b7]">
            {savedTapes.length === 0 ? (
              <p className="font-mono-tech text-[11px] text-[#787268] py-4 text-center">
                No custom tapes saved yet. Rename your tape and hit SAVE.
              </p>
            ) : (
              savedTapes.map((tape) => (
                <div
                  key={tape.id}
                  className="bg-[#f3efe8] border border-[#cdc7bc] rounded px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono-tech text-xs font-semibold text-[#232220] truncate">
                      {tape.name}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[#756f66]">
                      {tape.bpm} BPM · {tape.scale.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadTape(tape);
                        onClose();
                      }}
                      className="hw-btn px-2 py-1 rounded bg-[#3D6B82] text-white border border-[#2c5061] font-mono-tech text-[10px] font-semibold cursor-pointer"
                    >
                      LOAD
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTape(tape.id)}
                      className="hw-btn px-2 py-1 rounded bg-[#e2ddd4] text-[#5c5750] hover:text-[#E24E2A] border border-[#c2bbb0] font-mono-tech text-[10px] font-semibold cursor-pointer"
                    >
                      DEL
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Import share code */}
        <div className="flex flex-col gap-1.5">
          <span className="silkscreen">IMPORT TAPE CODE</span>
          <div className="flex gap-2">
            <input
              type="text"
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                if (importError) setImportError('');
              }}
              placeholder="Paste PT01:... code here"
              className="flex-1 rounded-md bg-[#f7f4ee] border border-[#c5bfb4] px-2.5 py-1.5 font-mono-tech text-xs text-[#232220] focus:outline-none focus:border-[#E24E2A]"
            />
            <button
              type="button"
              onClick={handleImport}
              disabled={!importText.trim()}
              className="hw-btn px-3 py-1.5 rounded-md bg-[#D49A2A] disabled:opacity-45 text-[#1f1e1c] border border-[#ae7c1d] font-mono-tech text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
            >
              LOAD
            </button>
          </div>
          {importError && (
            <span className="font-mono-tech text-[10px] text-[#E24E2A]">
              {importError}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
