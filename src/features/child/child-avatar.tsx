export function ChildAvatar({ name, photo }: { name: string; photo: string | null }) {
  return photo ? (
    <img src={photo} alt="" className="size-16 shrink-0 rounded-full object-cover" />
  ) : (
    <span
      aria-hidden
      className="grid size-16 shrink-0 place-items-center rounded-full bg-sunken text-2xl font-semibold text-accent"
    >
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
