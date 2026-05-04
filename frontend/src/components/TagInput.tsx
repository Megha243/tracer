import { useState, type KeyboardEvent } from "react";

interface TagInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}

const TagInput = ({ tags, onChange, disabled, placeholder = "Add a tag…" }: TagInputProps) => {
  const [input, setInput] = useState("");

  const addTag = (value: string) => {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed || trimmed.length > 50) return;
    if (tags.includes(trimmed)) { setInput(""); return; }
    onChange([...tags, trimmed]);
    setInput("");
  };

  const removeTag = (index: number) => {
    onChange(tags.filter((_, i) => i !== index));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(input);
    } else if (e.key === "Backspace" && !input && tags.length > 0) {
      removeTag(tags.length - 1);
    }
  };

  return (
    <div className="tag-input">
      <div className="tag-input__tags">
        {tags.map((tag, i) => (
          <span key={tag} className="tag-input__chip">
            {tag}
            {!disabled && (
              <button
                type="button"
                className="tag-input__remove"
                onClick={() => removeTag(i)}
                aria-label={`Remove ${tag}`}
              >
                &times;
              </button>
            )}
          </span>
        ))}
        <input
          className="tag-input__field"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => { if (input.trim()) addTag(input); }}
          placeholder={tags.length === 0 ? placeholder : ""}
          disabled={disabled}
        />
      </div>
      <span className="field__hint">Press Enter or comma to add. Backspace to remove.</span>
    </div>
  );
};

export default TagInput;
