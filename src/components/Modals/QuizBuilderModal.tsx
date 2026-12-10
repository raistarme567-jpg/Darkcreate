import React, { useEffect, useState } from 'react';
import { Check, HelpCircle, Layers, Plus, Trash2, X } from 'lucide-react';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const QuizBuilderModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isQuizBuilderOpen);
  const editingId = useRuntimeStore((s) => s.editingQuizQuestionId);
  const setQuizBuilderOpen = useRuntimeStore((s) => s.setQuizBuilderOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const activeScene = useSceneStore((s) => s.getActiveScene());
  const addQuizLevel = useSceneStore((s) => s.addQuizLevel);
  const addQuizQuestion = useSceneStore((s) => s.addQuizQuestion);
  const updateQuizQuestion = useSceneStore((s) => s.updateQuizQuestion);

  const quizData = activeScene.quizData || {
    levels: ['Level 1'],
    activeLevel: 'Level 1',
    questions: [],
  };

  const [level, setLevel] = useState(quizData.activeLevel || 'Level 1');
  const [newLevelInput, setNewLevelInput] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [points, setPoints] = useState(10);

  useEffect(() => {
    if (!isOpen) return;
    if (editingId) {
      const existing = quizData.questions.find((q) => q.id === editingId);
      if (existing) {
        setLevel(existing.level);
        setQuestionText(existing.question);
        setOptions(existing.options.length >= 2 ? [...existing.options] : ['', '']);
        setCorrectIndex(existing.correctIndex);
        setPoints(existing.points || 10);
        return;
      }
    }
    setLevel(quizData.activeLevel || 'Level 1');
    setQuestionText('');
    setOptions(['', '', '', '']);
    setCorrectIndex(0);
    setPoints(10);
  }, [isOpen, editingId, quizData.activeLevel, quizData.questions]);

  if (!isOpen) return null;

  const handleAddOption = () => {
    setOptions((prev) => [...prev, '']);
  };

  const handleRemoveOption = (idx: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, i) => i !== idx));
    if (correctIndex >= idx && correctIndex > 0) {
      setCorrectIndex((c) => Math.max(0, c - 1));
    }
  };

  const handleCreateLevel = () => {
    const clean = newLevelInput.trim();
    if (!clean) return;
    addQuizLevel(clean);
    setLevel(clean);
    setNewLevelInput('');
  };

  const handleSave = () => {
    const cleanQ = questionText.trim();
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
    if (!cleanQ) {
      showToast('Enter a quiz question first.');
      return;
    }
    if (cleanOpts.length < 2) {
      showToast('Provide at least 2 answer options.');
      return;
    }
    const safeCorrect = Math.min(correctIndex, cleanOpts.length - 1);

    if (editingId) {
      updateQuizQuestion(editingId, {
        level,
        question: cleanQ,
        options: cleanOpts,
        correctIndex: safeCorrect,
        points: Math.max(1, points),
      });
      showToast('Quiz question updated.');
    } else {
      addQuizQuestion({
        level,
        question: cleanQ,
        options: cleanOpts,
        correctIndex: safeCorrect,
        points: Math.max(1, points),
      });
      showToast(`Question added to ${level}.`);
    }
    setQuizBuilderOpen(false, null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl bg-[#0F141E] border border-[#242C3D] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#242C3D] bg-[#161B26]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300">
              <HelpCircle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                {editingId ? 'Edit Quiz Question' : 'Add Quiz Question'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Dark Create Quiz Builder · Unlimited Levels &amp; 2+ Answer Options
              </p>
            </div>
          </div>
          <button
            onClick={() => setQuizBuilderOpen(false, null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Level Selector + Add Unlimited Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1 flex items-center gap-1">
                <Layers className="w-3 h-3" /> Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full bg-[#161B26] border border-[#2A3347] rounded-lg px-3 py-2 text-xs text-white outline-none"
              >
                {quizData.levels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1">
                + New Level (Unlimited)
              </label>
              <div className="flex gap-1.5">
                <input
                  value={newLevelInput}
                  onChange={(e) => setNewLevelInput(e.target.value)}
                  placeholder={`Level ${quizData.levels.length + 1}`}
                  className="flex-1 bg-[#161B26] border border-[#2A3347] rounded-lg px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  onClick={handleCreateLevel}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Question */}
          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1">
              Question Prompt
            </label>
            <textarea
              rows={2}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Write your quiz question here..."
              className="w-full bg-[#161B26] border border-[#2A3347] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-amber-500"
            />
          </div>

          {/* Answer Options */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] uppercase tracking-wider text-slate-400">
                Options ({options.length}) · Select Correct Answer
              </label>
              <button
                onClick={handleAddOption}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600/20 border border-blue-500/30 text-blue-300 text-[11px] hover:bg-blue-600/30"
              >
                <Plus className="w-3 h-3" /> Add Option
              </button>
            </div>
            <div className="space-y-2">
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCorrectIndex(idx)}
                    title="Mark as correct answer"
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                      correctIndex === idx
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-[#161B26] border-[#2A3347] text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <input
                    value={opt}
                    onChange={(e) => {
                      const next = [...options];
                      next[idx] = e.target.value;
                      setOptions(next);
                    }}
                    placeholder={`Option ${idx + 1}`}
                    className="flex-1 bg-[#161B26] border border-[#2A3347] rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-blue-500"
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(idx)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Points */}
          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1">
              Score Points on Correct Answer
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              value={points}
              onChange={(e) => setPoints(Number(e.target.value) || 10)}
              className="w-32 bg-[#161B26] border border-[#2A3347] rounded-lg px-3 py-1.5 text-xs text-white tabular-nums outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[#242C3D] bg-[#161B26]">
          <button
            onClick={() => setQuizBuilderOpen(false, null)}
            className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950"
          >
            {editingId ? 'Save Changes' : 'Add to Quiz'}
          </button>
        </div>
      </div>
    </div>
  );
};
