const STEPS = [
  ["Tell us about your home", "City, home type and size. One question at a time, in your own words."],
  ["Get an all-in quote", "One total with GST and installation, itemised line by line."],
  ["Fit it, share it", "Match it to your budget by changing scope or materials, then send a PDF to your family."],
];

export default function Sections() {
  return (
    <div className="bg-bg">
      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
        <h2 className="font-serif text-2xl font-semibold sm:text-3xl">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="rounded-card border border-line bg-surface p-5">
              <span className="font-serif text-2xl text-accent">{i + 1}</span>
              <p className="mt-2 font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14 sm:px-8">
        <h2 className="font-serif text-2xl font-semibold sm:text-3xl">What is locked, and what could change</h2>
        <p className="mt-3 max-w-2xl text-muted">
          Almost everything in your quote is locked. A small ceiling, about 5% of the total, can change for two named reasons only.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-card bg-warn-soft p-5">
            <p className="font-semibold">Walls differ from the plan</p>
            <p className="mt-1 text-sm text-muted">If re-measuring the site shows different sizes, a few items may need small changes. You see the new figure first.</p>
          </div>
          <div className="rounded-card bg-warn-soft p-5">
            <p className="font-semibold">Hidden damage behind walls</p>
            <p className="mt-1 text-sm text-muted">If seepage or faulty wiring turns up, we share photos and ask for your approval before anything is added.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-16 sm:px-8">
        <div className="rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-semibold sm:text-3xl">Our one promise</h2>
          <p className="mt-3 max-w-2xl text-muted">The assistant never offers a discount. It fits the scope to your budget instead, and tells you exactly what changed.</p>
        </div>
      </section>
    </div>
  );
}
