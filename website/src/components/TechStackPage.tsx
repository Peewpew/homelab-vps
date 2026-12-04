import { useState } from 'react';
import {
  TechCategoryFilter,
  TechStackModule,
  filterTechStackModules,
} from '../data/techStackContent';
import { CodeBlock } from './CodeBlock';
import { ResilientImage } from './ResilientImage';

const FILTER_OPTIONS: TechCategoryFilter[] = [
  'All',
  'Docker',
  'Kubernetes',
  'Git',
  'Infrastructure',
  'Python & SQL',
];

function TechStackCard({ module }: { module: TechStackModule }) {
  const [activeExampleId, setActiveExampleId] = useState(module.examples[0].id);

  const activeExample =
    module.examples.find((ex) => ex.id === activeExampleId) ?? module.examples[0];

  return (
    <article className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Visualizing Picture */}
      <div className="lg:col-span-5 bg-zinc-100/70 dark:bg-zinc-950/60 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 flex items-center">
        <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-white dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800">
          <ResilientImage
            src={module.image}
            alt={module.imageAlt}
            fallbackTitle={`${module.name} Architecture`}
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Summary & Compact Practical Example */}
      <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {module.context}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
              {module.name}
            </h2>
          </div>

          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
            {module.summary}
          </p>

          <ul className="space-y-1 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 list-disc pl-4">
            {module.capabilities.map((cap) => (
              <li key={cap}>{cap}</li>
            ))}
          </ul>
        </div>

        {/* Interactive Example */}
        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Real config from this setup
            </span>
            {module.examples.length > 1 && (
              <div
                role="tablist"
                aria-label={`${module.name} practical examples`}
                className="inline-flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700"
              >
                {module.examples.map((ex) => {
                  const selected = ex.id === activeExample.id;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveExampleId(ex.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                      }`}
                    >
                      {ex.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <CodeBlock
            filename={activeExample.filename}
            language={activeExample.language}
            code={activeExample.snippet}
          />

          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            <span className="font-semibold text-zinc-900 dark:text-zinc-200">What it does:</span>{' '}
            {activeExample.outcome}
          </p>
        </div>
      </div>
    </article>
  );
}

export function TechStackPage() {
  const [filter, setFilter] = useState<TechCategoryFilter>('All');
  const modules = filterTechStackModules(filter);

  return (
    <section className="py-10 lg:py-14 bg-zinc-50 dark:bg-zinc-950 min-h-[calc(100vh-8rem)]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        {/* Header & Filter */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Education &amp; Practical Tooling
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 [text-wrap:balance]">
              Tech stack &amp; homelab workflow
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300">
              Tools from my DevOps studies and VPS setup — grouped into five areas with simple,
              real configs from this project.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter tech stack showcase"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 border border-transparent dark:border-zinc-800 rounded-lg self-start lg:self-auto shrink-0"
          >
            {FILTER_OPTIONS.map((option) => {
              const isSelected = filter === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setFilter(option)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5 Compact Stack Summary Modules */}
        <div className="space-y-6">
          {modules.map((module) => (
            <TechStackCard key={module.id} module={module} />
          ))}
        </div>
      </div>
    </section>
  );
}
