import React from 'react';
import { FolderGit2, Plus, Trash2 } from 'lucide-react';
import { StoryProject } from '../types/studio';
import { useAppPreferences } from '../contexts/AppPreferencesContext';

interface ProjectsViewProps {
  projects: StoryProject[];
  activeProjectId: string;
  loading: boolean;
  isAuthenticated: boolean;
  onSelectProject: (project: StoryProject) => void;
  onCreateNewProject: () => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  activeProjectId,
  loading,
  isAuthenticated,
  onSelectProject,
  onCreateNewProject,
  onDeleteProject,
}) => {
  const { t } = useAppPreferences();

  return (
    <div className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-6 space-y-5 shadow-xs dark:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-white/8 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
            {t.projects.title}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            {isAuthenticated ? t.projects.syncedHint : t.projects.guestHint}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewProject}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.projects.newEpisode}</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 rounded-lg bg-neutral-100 dark:bg-white/5 animate-pulse"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <FolderGit2 className="w-8 h-8 text-neutral-400 dark:text-neutral-500 mx-auto" />
          <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
            {t.projects.emptyTitle}
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
            {t.projects.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 dark:divide-white/8">
          {projects.map((p) => {
            const isActive = p.id === activeProjectId;
            return (
              <div
                key={p.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-neutral-50 dark:hover:bg-white/[0.02] px-2 rounded-lg transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectProject(p)}
                  className="flex-1 text-left min-w-[220px]"
                >
                  <p className="text-sm font-medium text-neutral-900 dark:text-white">
                    {p.title}{' '}
                    {isActive && (
                      <span className="text-xs font-normal text-amber-700 dark:text-[#E5A93C] ml-1.5">
                        {t.projects.activeBadge}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono tabular-nums">
                    {p.aspectRatio} · {p.sceneCount} {t.projects.scenesUnit} ·{' '}
                    {Math.round(p.totalDurationSec)}s · {p.language}
                  </p>
                </button>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400 capitalize">
                    {p.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(p.id)}
                    aria-label={`${t.projects.deleteAria} ${p.title}`}
                    className="p-2 text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
