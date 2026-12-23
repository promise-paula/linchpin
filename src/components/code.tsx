export function Code({ children }: { children: string }) {
  return (
    <pre tabIndex={0} className="slab mt-5 overflow-x-auto p-4 font-mono text-small sm:p-5">
      <code>{children}</code>
    </pre>
  );
}
