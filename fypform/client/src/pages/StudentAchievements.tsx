import { demoAwards, type PracticeAward } from "./demoAwards";
import { useDesktopPageMotion } from "@/hooks/useDesktopPageMotion";
import { Sections } from "./StudentTools";
import { useState } from "react";
import AchievementGallery from "./AchievementGallery";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Award, Leaf, Plus, Share2, Play, Pause, Search } from "lucide-react";
import {
  achievementCategories,
  achievementInput,
  evidenceInput,
  evidenceKind,
  evidenceLimit,
} from "@shared/achievements";
import { downloadAchievementEvidence } from "@/lib/achievementEvidence";
import type { z } from "zod";
import { trpc } from "@/lib/trpc";
import "./student-achievements.css";

const examples = [
  "Workshops, online courses, and professional certificates",
  "Hackathons, sporting events, and academic awards",
  "Club committees, student representation, and event leadership",
  "Tutoring, outreach, and charity events",
  "Recycling drives, campus clean-ups, and awareness campaigns",
  "Projects and achievements outside the other categories",
];

export default function StudentAchievements({
  client,
  accountId,
  galleryHeader,
  demo,
}: {
  demo?: number;
  client: ReturnType<typeof trpc.createClient>;
  accountId: string;
  galleryHeader: HTMLDivElement | null;
}) {
  const [category, setCategory] =
    useState<(typeof achievementCategories)[number]>();
  const [formOpen, setFormOpen] = useState(false);
  const [validation, setValidation] = useState("");
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [fileName, setFileName] = useState("");
  const [focusedId, setFocusedId] = useState<number>();
  const [readingEvidence, setReadingEvidence] = useState(false);
  const [showClip, setShowClip] = useState(false);
  const reducedMotion = useReducedMotion();
  const cache = useQueryClient();
  const queryKey = ["private-achievements", accountId];
  const [examplesList, practice] = useState<PracticeAward[]>(() =>
    demo ? demoAwards(demo) : []
  );
  const portfolio = useQuery({
    queryKey,
    enabled: !demo,
    queryFn: () => client.studentPortal.achievements.query(),
  });
  const refresh = () =>
    demo ? Promise.resolve() : cache.invalidateQueries({ queryKey });
  const add = useMutation({
    mutationFn: async (
      draft: z.infer<typeof achievementInput> & {
        evidence?: z.infer<typeof evidenceInput>;
      }
    ) => {
      if (!demo) return client.studentPortal.addAchievement.mutate(draft);
      const id = Date.now();
      practice(old => [
        {
          ...draft,
          id,
          file: draft.evidence,
          hasEvidence: !!draft.evidence,
          shared: false,
        },
        ...old,
      ]);
      return id;
    },
    onSuccess: async id => {
      await refresh();
      setNotice(
        demo
          ? "Added to this practice collection until you leave the page."
          : "Achievement saved privately in your collection."
      );
      galleryHeader?.scrollIntoView({ block: "start" });
      setSearch("");
      setFileName("");
      setFormOpen(false);
      setCategory(undefined);
      setFilter("");
      setSection("Showcase");
      setFocusedId(id);
    },
  });
  const remove = useMutation({
    mutationFn: async (id: number) => {
      if (demo) practice(old => old.filter(x => x.id !== id));
      else await client.studentPortal.deleteAchievement.mutate(id);
    },
    onSuccess: refresh,
  });
  const share = useMutation({
    mutationFn: async (input: { id: number; shared: boolean }) => {
      if (demo) {
        practice(old =>
          old.map(x => (x.id === input.id ? { ...x, shared: input.shared } : x))
        );
        setNotice("Practice only. No advisor received this item.");
      } else await client.studentPortal.shareAchievement.mutate(input);
    },
    onSuccess: refresh,
  });
  const download = useMutation({
    mutationFn: async (id: number) => {
      if (!demo) return client.studentPortal.achievementEvidence.query(id);
      const file = examplesList.find(x => x.id === id)?.file;
      if (!file) throw Error("Evidence unavailable");
      return file;
    },
    onSuccess: downloadAchievementEvidence,
  });
  const rows = demo ? examplesList : (portfolio.data ?? []);
  const [section, setSection] = useState("Showcase");
  const motionScope = useDesktopPageMotion<HTMLElement>(section);
  const visibleRows = rows.filter(
    row =>
      (section !== "Sharing" || row.shared) &&
      (section !== "Sustainability" || row.category === "Sustainability") &&
      (!filter || row.category === filter) &&
      (row.title + " " + row.issuer + " " + row.contribution)
        .toLowerCase()
        .includes(search.toLowerCase().trim())
  );
  const activeIndex = Math.max(
    0,
    rows.findIndex(row => row.id === focusedId)
  );

  return (
    <section
      className="student-panel achievement-portfolio"
      ref={motionScope}
      id="student-achievements"
      aria-labelledby="achievement-heading"
    >
      <header className="achievement-hero">
        <div className="achievement-hero-copy"><span className="achievement-eyebrow"><Award size={16} aria-hidden="true" /> YOUR STORY BEYOND THE CLASSROOM</span>
        <h2 id="achievement-heading">Your achievements,<br/><em>beautifully kept.</em></h2>
        <p>
          {demo
            ? "Try a sample upload or preview sharing. Changes are temporary and stay in this browser."
            : "Add certificates or photos, then choose what your advisor can see."}
        </p>
        </div><div className="achievement-hero-aside"><span className="achievement-hero-count"><strong>{rows.length}</strong><small>moments collected</small></span><button
          className="aiu-primary-action"
          type="button"
          aria-expanded={formOpen}
          aria-controls="achievement-editor"
          onClick={() => {
            setFormOpen(!formOpen);
            setValidation("");
            add.reset();
          }}
        >
          <Plus size={17} aria-hidden="true" />{" "}
          {formOpen ? "Close form" : "Add achievement"}
        </button></div>
      </header>
      {galleryHeader &&
        createPortal(
          <AchievementGallery
            key={accountId}
            client={demo ? undefined : client}
            practice={demo ? examplesList : undefined}
            items={rows}
            activeIndex={activeIndex}
            onSelect={index => setFocusedId(rows[index]?.id)}
            onDownload={id => download.mutate(id)}
            downloading={download.isPending}
            loading={portfolio.isLoading}
            error={!!portfolio.error}
          />,
          galleryHeader
        )}
      <div className="achievement-overview" aria-label="Collection summary"><div><Award size={19} aria-hidden="true"/><strong>{rows.length}</strong><span>In your collection</span></div><div><Leaf size={19} aria-hidden="true"/><strong>{rows.filter(row => row.category === "Sustainability").length}</strong><span>Sustainability contributions</span></div><div><Share2 size={19} aria-hidden="true"/><strong>{rows.filter(row => row.shared).length}</strong><span>Shared with advisor</span></div></div>
      <div className="achievement-campus">
        <button
          type="button"
          aria-expanded={showClip}
          aria-controls="achievement-campus-clip"
          onClick={() => setShowClip(!showClip)}
        >
          {showClip ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}{showClip ? "Hide campus film" : "Watch the campus film"}
        </button>
        <div id="achievement-campus-clip">
          {showClip && (
            <video
              controls
              muted
              playsInline
              preload="none"
              poster="/albukhary-campus.jpg"
              aria-label="Silent animated campus photograph"
            >
              <source src="/achievement-campus.mp4" type="video/mp4" />
            </video>
          )}
        </div>
      </div>
      {notice && (
        <p className="achievement-success" role="status">
          {notice}
        </p>
      )}
      <AnimatePresence initial={false}>
        {formOpen && (
          <motion.div
            id="achievement-editor"
            className="achievement-editor"
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="achievement-flow">
              <span data-active={!category}>01 · Choose a category</span>
              <span data-active={!!category}>
                02 · Add your story & evidence
              </span>
              <span>03 · Save to your collection</span>
            </div>
            <fieldset>
              <legend>What are you proud of?</legend>
              <div className="achievement-categories">
                {achievementCategories.map((option, index) => (
                  <label key={option}>
                    <input
                      type="radio"
                      name="achievement-category"
                      checked={category === option}
                      onChange={() => setCategory(option)}
                    />
                    <strong>{option}</strong>
                    <small>{examples[index]}</small>
                  </label>
                ))}
              </div>
            </fieldset>
            {category && (
              <form
                onSubmit={async event => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  const draft = achievementInput.safeParse({
                    category,
                    title: fields.get("title"),
                    date: fields.get("date"),
                    issuer: fields.get("issuer"),
                    contribution: fields.get("contribution"),
                  });
                  setValidation(
                    draft.success
                      ? ""
                      : "Enter a title and a valid achievement date."
                  );
                  if (!draft.success) return;
                  const file = fields.get("evidence");
                  if (!(file instanceof File) || !file.size) {
                    add.mutate(draft.data);
                    return;
                  }
                  if (file.size > evidenceLimit) {
                    setValidation("Choose a file no larger than 2 MB.");
                    return;
                  }
                  setReadingEvidence(true);
                  try {
                    const bytes = new Uint8Array(await file.arrayBuffer());
                    let binary = "";
                    for (const byte of bytes)
                      binary += String.fromCharCode(byte);
                    const evidence = evidenceInput.safeParse({
                      kind: fields.get("evidenceKind"),
                      mime: file.type,
                      data: btoa(binary),
                    });
                    if (evidence.success)
                      add.mutate({ ...draft.data, evidence: evidence.data });
                    else
                      setValidation(
                        "Select the evidence type and choose a PDF, PNG, or JPEG."
                      );
                  } catch {
                    setValidation(
                      "Couldn’t read this file. Choose it again and retry."
                    );
                  } finally {
                    setReadingEvidence(false);
                  }
                }}
              >
                <div className="achievement-fields">
                  <label>
                    Achievement title
                    <input
                      name="title"
                      required
                      maxLength={120}
                      placeholder="e.g. Data visualisation workshop"
                    />
                  </label>
                  <label>
                    Date
                    <input name="date" required type="date" />
                  </label>
                  <label>
                    Issuer or organization (optional)
                    <input name="issuer" maxLength={120} />
                  </label>
                  <label>
                    {category === "Sustainability"
                      ? "Your contribution and its impact (optional)"
                      : "Your role or what you learned (optional)"}
                    <textarea
                      name="contribution"
                      rows={3}
                      maxLength={1000}
                      placeholder="What did you do, learn or contribute?"
                    />
                  </label>
                </div>
                <fieldset className="achievement-evidence">
                  <legend>Supporting evidence (optional)</legend>
                  <p>
                    Attach one PDF, PNG, or JPEG up to 2 MB. Activity photos
                    must be PNG or JPEG.
                  </p>
                  <div className="achievement-fields">
                    <label>
                      Evidence type
                      <select name="evidenceKind" defaultValue="">
                        <option value="">Choose a type</option>
                        {evidenceKind.options.map(kind => (
                          <option key={kind}>{kind}</option>
                        ))}
                      </select>
                    </label>
                    <label className="achievement-file-picker">
                      Choose a certificate or activity photo
                      <input
                        name="evidence"
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        onChange={event =>
                          setFileName(event.target.files?.[0]?.name ?? "")
                        }
                      />
                      <small>
                        {fileName ||
                          "Optional · PDF, PNG or JPEG · Maximum 2 MB"}
                      </small>
                    </label>
                  </div>
                </fieldset>
                {(validation || add.error) && (
                  <p role="alert">{validation || add.error?.message}</p>
                )}
                <p className="achievement-privacy-note">
                  Only you can see a new achievement. Share it with your
                  assigned advisor later from its card.
                </p>
                <button
                  type="submit"
                  className="aiu-primary-action"
                  disabled={add.isPending || readingEvidence}
                >
                  {add.isPending || readingEvidence
                    ? "Saving…"
                    : "Save privately"}
                </button>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="achievement-timeline">
        <Sections
          names={["Showcase", "Sustainability", "Sharing"]}
          selected={section}
          change={next => {
            setSection(next);
            setFilter("");
            setSearch("");
          }}
        />
        <div className="achievement-collection-heading"><div><span className="achievement-eyebrow">EXPLORE YOUR MILESTONES</span><h3>
          {section === "Sharing"
            ? "Shared with your advisor"
            : section === "Sustainability"
              ? "Sustainability contributions"
              : "Your achievement collection"}
        </h3></div><p>{visibleRows.length} shown in this view</p></div>
        {section === "Sharing" && (
          <p>
            Manage shared records below. Share additional items from Showcase.
          </p>
        )}
        {!demo && portfolio.isPending && (
          <p role="status">Loading your achievements…</p>
        )}
        {portfolio.error && (
          <p role="alert">
            Couldn’t load your achievements.{" "}
            <button type="button" onClick={() => void portfolio.refetch()}>
              Try again
            </button>
          </p>
        )}
        {remove.error && (
          <p role="alert">Couldn’t remove the achievement. Try again.</p>
        )}
        {(share.error || download.error) && (
          <p role="alert">{(share.error || download.error)?.message}</p>
        )}
        {(demo || portfolio.isSuccess) && !rows.length && (
          <p>
            Add your first workshop, award, volunteer activity, or
            sustainability contribution.
          </p>
        )}
        {!!rows.length && (
          <>
            <div className="achievement-controls">
            <label className="achievement-search">
              <span><Search size={16} aria-hidden="true" /> Search collection</span>
              <input
                type="search"
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search titles, organisations or your contribution"
              />
            </label>
            <label>
              Filter by category
              <select
                value={filter}
                onChange={event => setFilter(event.target.value)}
              >
                <option value="">All categories</option>
                {achievementCategories.map(option => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            </div>
            {!visibleRows.length && (
              <p>
                No achievements match your search. Try another keyword or
                category.
              </p>
            )}
            <ol>
              {visibleRows.map(row => (
                <li key={row.id}>
                  <div className="achievement-item-heading">
                    <span>
                      {row.category === "Sustainability" && (
                        <Leaf size={14} aria-hidden="true" />
                      )}
                      {row.category}
                    </span>
                    <time dateTime={row.date}>{row.date}</time>
                  </div>
                  <h4>{row.title}</h4>
                  {row.issuer && <p>{row.issuer}</p>}
                  <details className="achievement-card-details">
                    <summary>View achievement details</summary>
                    <p>{row.contribution || "No description added."}</p>
                    <p>
                      {row.hasEvidence
                        ? "Supporting evidence is available to download below."
                        : "No supporting evidence attached."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFocusedId(row.id);
                        galleryHeader?.scrollIntoView({
                          behavior: reducedMotion ? "auto" : "smooth",
                          block: "start",
                        });
                      }}
                    >
                      Show in my header gallery
                    </button>
                  </details>
                  <p>
                    <strong>
                      {row.shared ? "Shared with advisor" : "Private"}
                    </strong>
                  </p>
                  <div className="achievement-item-actions">
                    {row.hasEvidence && (
                      <button
                        type="button"
                        disabled={download.isPending}
                        onClick={() => download.mutate(row.id)}
                      >
                        Download evidence
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={share.isPending}
                      onClick={() =>
                        share.mutate({ id: row.id, shared: !row.shared })
                      }
                    >
                      {row.shared
                        ? "Make private"
                        : demo
                          ? "Preview sharing"
                          : "Share with advisor"}
                    </button>
                    <button
                      type="button"
                      disabled={remove.isPending}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Remove this achievement from your timeline?"
                          )
                        )
                          remove.mutate(row.id);
                      }}
                    >
                      Remove <span className="sr-only">{row.title}</span>
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}
