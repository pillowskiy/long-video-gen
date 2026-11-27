import { MessageSquarePlus, X } from 'lucide-react';

import type { Keyframe, Line, Look, Reference, Segment } from '#shared/api/contract.ts';
import { Avatar } from '#shared/ui/Avatar/index.ts';
import { Button } from '#shared/ui/Button/index.ts';
import { cn } from '#shared/ui/cn.ts';
import { Field } from '#shared/ui/Field/index.ts';
import { fieldClass, Input, Textarea } from '#shared/ui/Input/index.ts';
import { Select } from '#shared/ui/Select/index.ts';

// The fields of each part of the description. `path` is where the part sits in the description,
// so the API's complaints about an invalid revision land on the field they are about.

type Issues = Map<string, string>;

/** A reference as the editors show it: its name and its drawing, once made. */
export type Cast = { id: string; name: string; image: string | undefined };

/** The look reads as text and is edited in place, growing with what is written. */
export function LookFields({
  look,
  onChange,
  issues,
}: {
  look: Look;
  onChange: (look: Look) => void;
  issues: Issues;
}) {
  const fields = [
    { name: 'style', label: 'Style' },
    { name: 'mood', label: 'Mood' },
    { name: 'camera', label: 'Camera' },
  ] as const;

  return (
    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
      {fields.map((field) => (
        <label key={field.name} className="flex flex-col gap-0.5">
          <span className="text-caption text-subtle">{field.label}</span>
          <textarea
            rows={1}
            value={look[field.name]}
            aria-invalid={issues.has(`bible.look.${field.name}`)}
            onChange={(event) => onChange({ ...look, [field.name]: event.target.value })}
            className="field-sizing-content -mx-2 resize-none rounded-field bg-transparent px-2 py-1 text-[15px] leading-snug outline-none hover:bg-surface focus:bg-surface aria-invalid:bg-failed-surface"
          />
          {issues.get(`bible.look.${field.name}`) && (
            <span className="text-caption text-failed">
              {issues.get(`bible.look.${field.name}`)}
            </span>
          )}
        </label>
      ))}
    </div>
  );
}

export function ReferenceFields({
  reference,
  path,
  onChange,
  issues,
}: {
  reference: Reference;
  path: string;
  onChange: (reference: Reference) => void;
  issues: Issues;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Field label="Name" error={issues.get(`${path}.name`)}>
        <Input
          value={reference.name}
          onChange={(event) => onChange({ ...reference, name: event.target.value })}
        />
      </Field>
      <Field label="How it looks" error={issues.get(`${path}.description`)}>
        <Textarea
          value={reference.description}
          className="min-h-11"
          onChange={(event) => onChange({ ...reference, description: event.target.value })}
        />
      </Field>
    </div>
  );
}

/** Who is in a frame or a part, picked from the cast. */
function ShowsPicker({
  cast,
  shows,
  onChange,
  error,
}: {
  cast: Cast[];
  shows: string[];
  onChange: (shows: string[]) => void;
  error: string | undefined;
}) {
  const toggle = (id: string) =>
    onChange(shows.includes(id) ? shows.filter((each) => each !== id) : [...shows, id]);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-caption font-semibold text-muted">Shows</span>
      <div className="flex flex-wrap gap-1.5">
        {cast.map((member) => {
          const shown = shows.includes(member.id);
          return (
            <button
              key={member.id}
              type="button"
              aria-pressed={shown}
              onClick={() => toggle(member.id)}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-full border pr-3 pl-1 max-sm:h-11 text-[13px] font-semibold transition-colors',
                shown
                  ? 'border-foreground/60 bg-surface text-foreground'
                  : 'border-border-strong text-muted opacity-70 hover:opacity-100',
              )}
            >
              <Avatar name={member.name} image={member.image} size="xs" className="ring-0" />
              {member.name}
            </button>
          );
        })}
      </div>
      {error && <span className="text-caption text-failed">{error}</span>}
    </div>
  );
}

export function KeyframeFields({
  keyframe,
  cast,
  path,
  onChange,
  issues,
}: {
  keyframe: Keyframe;
  cast: Cast[];
  path: string;
  onChange: (keyframe: Keyframe) => void;
  issues: Issues;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Field label="The opening frame" error={issues.get(`${path}.description`)}>
        <Textarea
          value={keyframe.description}
          className="min-h-11"
          onChange={(event) => onChange({ ...keyframe, description: event.target.value })}
        />
      </Field>
      <ShowsPicker
        cast={cast}
        shows={keyframe.shows}
        error={issues.get(`${path}.shows`)}
        onChange={(shows) => onChange({ ...keyframe, shows })}
      />
    </div>
  );
}

/** What is said in a part, one line per speaker, kept apart from the action. */
function LinesEditor({
  lines,
  cast,
  path,
  onChange,
  issues,
}: {
  lines: Line[];
  cast: Cast[];
  path: string;
  onChange: (lines: Line[]) => void;
  issues: Issues;
}) {
  const speakers = cast.map((member) => ({ value: member.id, label: member.name }));
  const change = (index: number, line: Line) =>
    onChange(lines.map((each, at) => (at === index ? line : each)));

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-caption font-semibold text-muted">Lines</span>
      {lines.map((line, index) => (
        <div key={index} className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <Select
              aria-label="Speaker"
              value={line.speaker}
              onValueChange={(speaker) => change(index, { ...line, speaker })}
              options={speakers}
              className="w-32 shrink-0"
            />
            <input
              aria-label="What is said"
              value={line.text}
              placeholder="What is said"
              aria-invalid={issues.has(`${path}.lines.${index}.text`)}
              onChange={(event) => change(index, { ...line, text: event.target.value })}
              className={cn(fieldClass, 'h-10 min-w-0 flex-1 italic')}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Remove the line"
              onClick={() => onChange(lines.filter((_, at) => at !== index))}
            >
              <X />
            </Button>
          </div>
          {issues.get(`${path}.lines.${index}.text`) && (
            <span className="text-caption text-failed">
              {issues.get(`${path}.lines.${index}.text`)}
            </span>
          )}
        </div>
      ))}
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        disabled={cast.length === 0}
        onClick={() => onChange([...lines, { speaker: cast[0]?.id ?? '', text: '' }])}
      >
        <MessageSquarePlus />
        Add a line
      </Button>
    </div>
  );
}

export function SegmentFields({
  segment,
  cast,
  path,
  onChange,
  issues,
  compact = false,
}: {
  segment: Segment;
  cast: Cast[];
  path: string;
  onChange: (segment: Segment) => void;
  issues: Issues;
  /** Only what a remake usually changes: the action, camera, sound and lines. */
  compact?: boolean;
}) {
  const seconds = issues.get(`${path}.seconds`);

  return (
    <div className="flex flex-col gap-4">
      <Field label="Action" error={issues.get(`${path}.action`)}>
        <Textarea
          value={segment.action}
          className="min-h-11"
          onChange={(event) => onChange({ ...segment, action: event.target.value })}
        />
      </Field>
      <div className={cn('grid gap-3', !compact && 'grid-cols-[1fr_5.5rem]')}>
        <Field label="Camera" error={issues.get(`${path}.camera`)}>
          <Input
            value={segment.camera}
            onChange={(event) => onChange({ ...segment, camera: event.target.value })}
          />
        </Field>
        {!compact && (
          <Field label="Seconds">
            <Input
              type="number"
              min={0.5}
              step={0.5}
              value={segment.seconds}
              aria-invalid={seconds !== undefined}
              className="tabular-nums"
              onChange={(event) =>
                onChange({ ...segment, seconds: event.target.valueAsNumber || 0 })
              }
            />
          </Field>
        )}
        {/* The narrow column cannot hold a sentence, so its complaint spans the row. */}
        {!compact && seconds && (
          <p className="col-span-2 -mt-1 text-caption text-failed">{seconds}</p>
        )}
      </div>
      <Field label="Sound" error={issues.get(`${path}.sound`)}>
        <Input
          value={segment.sound}
          placeholder="What is heard besides the lines"
          onChange={(event) => onChange({ ...segment, sound: event.target.value })}
        />
      </Field>
      {!compact && (
        <ShowsPicker
          cast={cast}
          shows={segment.shows}
          error={issues.get(`${path}.shows`)}
          onChange={(shows) => onChange({ ...segment, shows })}
        />
      )}
      <LinesEditor
        lines={segment.lines}
        cast={cast}
        path={path}
        issues={issues}
        onChange={(lines) => onChange({ ...segment, lines })}
      />
    </div>
  );
}
