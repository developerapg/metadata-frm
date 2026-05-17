export interface ConnectionDto {
  id: number;
  name: string;
  engine: 'postgres';
  host: string;
  port: number;
  database: string;
  schema: string;
  username: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectionInputDto {
  name: string;
  host: string;
  port: number;
  database: string;
  schema: string;
  username: string;
  password?: string;
}

export interface TestConnectionResult {
  ok: boolean;
  error?: string;
  serverVersion?: string;
}
