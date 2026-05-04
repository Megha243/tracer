import { useState, type KeyboardEvent } from "react";
import type { ProjectTag } from "../types/project";

interface TagSelectorProps {
  /** Available tags defined at the project level */
  availableTags: ProjectTag[];
  /** Currently selected tag names */
  selected: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
  /** If true, allow creating new tags inline (calls onCreateTag) */
  allowCreate?: boolean;
  onCreateTag?: (name: string) => void;
}

/**
 * Tag selector — shows a dropdown of project-defined tags + chips for selected ones.
 * Optionally allows inline creation of new tags if `allowCreate` is true.
 */
const TagSelector = ({
  availableTags,
  selected,
  onChange,
  disabled,
  allowCreate = false,
  onCreateTag,
}: TagSelectorProps) => {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = availableTags.filter(
    (t) => !selected.includes(t.name) && t.name.includes(input.toLowerCase()),
  );

  const addTag = (name: string) => {
    const normalized = name.trim().toLowerCase();
    if (!normalized || selected.includes(normalized)) return;
    onChange([...selected, normalized]);
    setInput("");
    setOpen(false);
  };

  const removeTag = (name: string) => {
    onChange(selected.filter((t) => t !== name));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !input && selected.length > 0) {
      removeTag(selected[selected.length - 1]);
    } else if (e.key === "Enter" && input.trim()) {
      e.preventDefault();
      const match = filtered.find((t) => t.name === input.trim().toLowerCase());
      if (match) {
        addTag(match.name);
      } else if (allowCreate && onCreateTag) {
        onCreateTag(input.trim().toLowerCase());
        addTag(input.trim().toLowerCase());
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="tag-input" style={{ position: "relative" }}>
      <div className="tag-input__tags">
        {selected.map((tag) => (
          <span key={tag} className="tag-input__chip">
            {tag}
            {!disabled && (
              <button
                type="button"
                className="tag-input__remove"
                onClick={() => removeTag(tag)}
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
          onChange={(e) => { setInput(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={handleKeyDown}
          placeholder={selected.length === 0 ? "Select tags…" : ""}
          disabled={disabled}
          aria-expanded={open}
          role="combobox"
          aria-haspopup="listbox"
        />
      </div>

      {open && (filtered.length > 0 || (allowCreate && input.trim())) && (
        <ul
          className="tag-input__dropdown"
          role="listbox"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            maxHeight: 160,
            overflowY: "auto",
            background: "var(--c-surface, #fff)",
            border: "1px solid var(--c-border, #ddd)",
            borderRadius: 6,
            margin: "4px 0 0",
            padding: 0,
            listStyle: "none",
            zIndex: 50,
            boxShadow: "0 4px 12px rgba(0,0,0,.08)",
          }}
        >
          {filtered.map((t) => (
            <li
              key={t.id}
              role="option"
              aria-selected={false}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addTag(t.name)}
              style={{
                padding: "6px 10px",
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              {t.name}
            </li>
          ))}
          {allowCreate && input.trim() && !availableTags.some((t) => t.name === input.trim().toLowerCase()) && (
            <li
              role="option"
              aria-selected={false}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (onCreateTag) onCreateTag(input.trim().toLowerCase());
                addTag(input.trim().toLowerCase());
              }}
              style={{
                padding: "6px 10px",
                cursor: "pointer",
                fontSize: 13,
                fontStyle: "italic",
                color: "var(--c-primary, #0066cc)",
              }}
            >
              + Create &ldquo;{input.trim().toLowerCase()}&rdquo;
            </li>
          )}
        </ul>
      )}

      <span className="field__hint">
        {allowCreate ? "Select or type to create a new tag." : "Select from project tags."}
      </span>
    </div>
  );
};

export default TagSelector;
