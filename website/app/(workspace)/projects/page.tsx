import Link from "next/link";
import { getWorkspaceProjects } from "../../../api/projects/server";
import { Icon } from "../../components/icons";
import { FirstProjectForm, NewProjectButton } from "../../components/project-buttons";

export const metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const projects = await getWorkspaceProjects();

  return (
    <div className="content">
      <header className="page-heading">
        <h1>Projects</h1>
        {projects.length > 0 && <NewProjectButton />}
      </header>
      {projects.length === 0 ? (
        <section className="first-project">
          <div className="first-project-copy">
            <h2>Create your first project</h2>
            <p className="subtle">Add product materials and test your chatbot in one place.</p>
            <FirstProjectForm />
          </div>
        </section>
      ) : (
        <ul className="project-grid" aria-label="Your projects">
          {projects.map((project) => (
            <li key={project.id}>
              <Link className="project-card" href={`/projects/${project.id}`}>
                <span className="project-card-top">
                  <Icon name="folder" className="project-card-folder" size={20} />
                  <Icon name="arrow-up-right" className="project-card-arrow" size={16} />
                </span>
                <span className="row-label">
                  <strong>{project.name}</strong>
                  <small>{project.materialCount} {project.materialCount === 1 ? "material" : "materials"}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
