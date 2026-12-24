/** `characters` in the order they are listed in; those without a name come last. */
export function sortByName<T extends { name: string }>(characters: T[]): T[] {
  return [...characters].sort((a, b) => {
    if (!a.name.trim() !== !b.name.trim()) return a.name.trim() ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}
