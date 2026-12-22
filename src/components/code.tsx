export function Code({ children }: { children: string }) {
  return (
    <pre tabIndex={0} className="mt-5 overflow-x-auto rounded-control bg-field p-4 font-mono text-small text-on-field sm:p-5">
      <code>{children}</code>
    </pre>
  );
}
