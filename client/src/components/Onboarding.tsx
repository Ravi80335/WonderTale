/**
 * Onboarding — Child profile setup screen.
 *
 * Collects name, age, interests, and accessibility preferences before
 * starting the storytelling session. This information is sent to the
 * server to personalize the experience.
 *
 * Phase 3: Added reading preferences section for dyslexia/ADHD formatting.
 */
import { useState, type FormEvent } from "react";

export interface ChildProfile {
  name: string;
  age: number;
  interests: string[];
  /** Accessibility preferences selected during onboarding */
  accessibility: {
    dyslexia: boolean;
    adhd: boolean;
  };
}

interface OnboardingProps {
  onComplete: (profile: ChildProfile) => void;
}

const INTEREST_OPTIONS = [
  "🦕 Dinosaurs",
  "🚀 Space",
  "🧜 Ocean",
  "🏰 Castles",
  "🦁 Animals",
  "🧪 Science",
  "🎨 Art",
  "⚽ Sports",
  "🧙 Magic",
  "🤖 Robots",
  "🌋 Volcanoes",
  "🦋 Nature",
];

const READING_OPTIONS: Array<{
  key: "dyslexia" | "adhd";
  label: string;
  description: string;
  icon: string;
}> = [
  {
    key: "dyslexia",
    label: "Easy-read format",
    description: "Larger text with special spacing that's easier to follow",
    icon: "📖",
  },
  {
    key: "adhd",
    label: "One piece at a time",
    description: "Show the story one short segment at a time with a Next button",
    icon: "✨",
  },
];

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [accessibility, setAccessibility] = useState({ dyslexia: false, adhd: false });

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]
    );
  };

  const toggleAccessibility = (key: "dyslexia" | "adhd") => {
    setAccessibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onComplete({
      name: name.trim(),
      age: parseInt(age) || 8,
      interests: selectedInterests.map((i) => i.replace(/^.+\s/, "")), // Strip emoji
      accessibility,
    });
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-950 via-indigo-950 to-purple-950 text-white flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-5xl font-bold bg-linear-to-r from-amber-300 via-pink-400 to-purple-400 bg-clip-text text-transparent tracking-tight">
            ✨ WonderTale
          </h1>
          <p className="text-slate-400 mt-2 text-sm">Tell me about yourself!</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-slate-300 mb-2">
              What's your name?
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Maya"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-400/50 focus:ring-1 focus:ring-purple-400/30 transition-all"
              autoFocus
              required
            />
          </div>

          {/* Age */}
          <div>
            <label htmlFor="age" className="block text-sm font-medium text-slate-300 mb-2">
              How old are you?
            </label>
            <input
              id="age"
              type="number"
              min={4}
              max={14}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="8"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-400/50 focus:ring-1 focus:ring-purple-400/30 transition-all"
            />
          </div>

          {/* Interests */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">
              What do you love?{" "}
              <span className="text-slate-500">(pick as many as you want!)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((interest) => (
                <button
                  key={interest}
                  type="button"
                  onClick={() => toggleInterest(interest)}
                  className={`px-3 py-1.5 rounded-full text-sm transition-all cursor-pointer ${
                    selectedInterests.includes(interest)
                      ? "bg-purple-500/40 border border-purple-400 text-purple-200"
                      : "bg-white/5 border border-white/10 text-slate-400 hover:border-white/20"
                  }`}
                >
                  {interest}
                </button>
              ))}
            </div>
          </div>

          {/* Accessibility preferences */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              How do you like to read?{" "}
              <span className="text-slate-500">(optional)</span>
            </label>
            <p className="text-xs text-slate-600 mb-3">
              Choose any options that make reading easier and more fun for you.
            </p>
            <div className="space-y-2">
              {READING_OPTIONS.map(({ key, label, description, icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleAccessibility(key)}
                  className={`w-full flex items-start gap-3 px-4 py-3 rounded-xl text-left transition-all cursor-pointer border ${
                    accessibility[key]
                      ? "bg-amber-500/15 border-amber-400/60"
                      : "bg-white/3 border-white/8 hover:border-white/15"
                  }`}
                >
                  <span className="text-xl mt-0.5 shrink-0">{icon}</span>
                  <div>
                    <p className={`text-sm font-medium ${accessibility[key] ? "text-amber-200" : "text-slate-300"}`}>
                      {label}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{description}</p>
                  </div>
                  <span
                    className={`ml-auto mt-1 shrink-0 w-4 h-4 rounded border flex items-center justify-center text-xs transition-all ${
                      accessibility[key]
                        ? "bg-amber-400 border-amber-400 text-slate-900"
                        : "border-white/20"
                    }`}
                  >
                    {accessibility[key] ? "✓" : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full py-3 bg-linear-to-r from-purple-500 to-pink-500 rounded-xl font-medium text-white hover:from-purple-600 hover:to-pink-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-lg shadow-purple-500/20"
          >
            Let's start an adventure! 🚀
          </button>
        </form>
      </div>
    </div>
  );
}
