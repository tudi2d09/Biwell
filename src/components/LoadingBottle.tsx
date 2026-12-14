import { Bottle } from "./Bottle";

export function LoadingBottle({ label }: { label: string }) {
  return (
    <div role="status" className="grid flex-1 place-content-center justify-items-center gap-5 px-5 pb-24 text-kulit-muda">
      <Bottle level={0.1} loading className="h-40" />
      {label}
    </div>
  );
}
