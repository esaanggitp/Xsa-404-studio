import React from 'react';
import { FolderGit2, Plus, Trash2 } from 'lucide-react';
import { StoryProject } from '../types/studio';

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
  return (
    <div className="bg-[#141821] border border-white/8 rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Daftar Proyek Seri Storytelling</h2>
          <p className="text-xs text-neutral-400 mt-1">
            {isAuthenticated
              ? 'Tersinkronisasi dengan akun cloud Firestore pribadi Anda.'
              : 'Masuk dengan akun Google untuk menyimpan dan menyinkronkan proyek ke cloud.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewProject}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Episode Baru</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-lg bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <FolderGit2 className="w-8 h-8 text-neutral-500 mx-auto" />
          <p className="text-sm font-medium text-neutral-200">Belum ada proyek tersimpan</p>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">
            Buat naskah storytelling pertama Anda di tab Studio lalu klik Simpan Proyek untuk menyimpannya di sini.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/8">
          {projects.map((p) => {
            const isActive = p.id === activeProjectId;
            return (
              <div
                key={p.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02] px-2 rounded-lg transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectProject(p)}
                  className="flex-1 text-left min-w-[220px]"
                >
                  <p className="text-sm font-medium text-white">
                    {p.title}{' '}
                    {isActive && (
                      <span className="text-xs font-normal text-[#E5A93C] ml-1.5">· Aktif</span>
                    )}
                  </p>
                  <p className="text-xs text-neutral-400 mt-0.5 font-mono tabular-nums">
                    {p.aspectRatio} · {p.sceneCount} Adegan · {Math.round(p.totalDurationSec)}s ·{' '}
                    {p.language}
                  </p>
                </button>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-neutral-400 capitalize">{p.status}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(p.id)}
                    aria-label={`Hapus proyek ${p.title}`}
                    className="p-2 text-neutral-400 hover:text-red-400 rounded-lg transition-colors"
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
