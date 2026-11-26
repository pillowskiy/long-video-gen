import { useState } from 'react';
import { useNavigate } from 'react-router';

import { useProfiles } from '#features/profiles/hooks/useProfiles.ts';
import type { Aspect } from '#shared/api/contract.ts';
import { issuesByPath } from '#shared/api/http.ts';
import { parseUsd } from '#shared/money.ts';

import { leastOf, problemWith } from '../length.ts';
import { useCreateFilm } from './useFilms.ts';

/** The idea being written, with its length, frame, profile and draft budget, and starting it. */
export function useNewFilm() {
  const navigate = useNavigate();
  const profiles = useProfiles();
  const create = useCreateFilm();

  const [text, setText] = useState('');
  const [seconds, setSeconds] = useState(50);
  const [aspect, setAspect] = useState<Aspect>('16:9');
  const [chosen, setChosen] = useState<string>();
  const [budget, setBudget] = useState('0.10');

  const listed = profiles.data ?? [];
  const card =
    listed.find((each) => each.name === chosen) ??
    listed.find((each) => each.name === 'film') ??
    listed[0];
  const profile = card?.name;
  const draftBudget = parseUsd(budget);
  const fits = card !== undefined && problemWith(seconds, leastOf(card)) === undefined;

  const idea = { text: text.trim(), seconds, aspect };
  const complete =
    idea.text !== '' &&
    profile !== undefined &&
    fits &&
    draftBudget !== undefined &&
    draftBudget > 0;
  const film = complete ? { idea, profile, budget: draftBudget } : undefined;

  const start = () => {
    if (film) create.mutate(film, { onSuccess: ({ id }) => navigate(`/films/${id}`) });
  };

  return {
    text,
    setText,
    seconds,
    setSeconds,
    aspect,
    setAspect,
    profiles: listed,
    profile,
    card,
    setProfile: setChosen,
    budget,
    setBudget,
    draftBudget,
    issues: issuesByPath(create.error),
    ready: film !== undefined && !create.isPending,
    start,
  };
}
