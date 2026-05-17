export interface ProjectEntity {
  id: string;
  name: string;
  physicalTable: string;
  attributeCount: number;
  formCount: number;
}

export interface ProjectEntitiesResult {
  ingested: boolean;
  rootProjectId?: string;
  rootProjectName?: string;
  ingestedAt?: string;
  entities: ProjectEntity[];
}
