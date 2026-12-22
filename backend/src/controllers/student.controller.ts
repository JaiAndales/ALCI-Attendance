import { z } from 'zod';
import type { Request, Response } from 'express';
import { createStudent, getStudentById, getStudentQr, listStudents, updateStudent, updateStudentStatus } from '../services/student.service.js';
import { studentInputSchema, studentStatusSchema } from '../validation/student.js';

const idSchema = z.uuid();
const listSchema = z.object({ search: z.string().trim().max(120).optional(), gradeLevelId: z.uuid().optional(), sectionId: z.uuid().optional(), status: z.enum(['active', 'inactive', 'graduated', 'transferred', 'archived']).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25) });

function parseId(value: unknown, response: Response) {
  if (typeof value !== 'string') { response.status(400).json({ error: 'Student ID is invalid.' }); return null; }
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) { response.status(400).json({ error: 'Student ID is invalid.' }); return null; }
  return parsed.data;
}

export async function listStudentsController(request: Request, response: Response) {
  const filters = listSchema.parse(request.query);
  response.json(await listStudents(filters));
}
export async function createStudentController(request: Request, response: Response) {
  const input = studentInputSchema.parse(request.body);
  response.status(201).json(await createStudent(input));
}
export async function getStudentController(request: Request, response: Response) {
  const id = parseId(request.params.id, response); if (!id) return;
  const student = await getStudentById(id);
  if (!student) { response.status(404).json({ error: 'Student was not found.' }); return; }
  response.json(student);
}
export async function updateStudentController(request: Request, response: Response) {
  const id = parseId(request.params.id, response); if (!id) return;
  const student = await updateStudent(id, studentInputSchema.parse(request.body));
  if (!student) { response.status(404).json({ error: 'Student was not found.' }); return; }
  response.json(student);
}
export async function updateStudentStatusController(request: Request, response: Response) {
  const id = parseId(request.params.id, response); if (!id) return;
  const { status } = studentStatusSchema.parse(request.body);
  const student = await updateStudentStatus(id, status);
  if (!student) { response.status(404).json({ error: 'Student was not found.' }); return; }
  response.json(student);
}
export async function getQrController(request: Request, response: Response) {
  const id = parseId(request.params.id, response); if (!id) return;
  const qr = await getStudentQr(id);
  if (!qr) { response.status(404).json({ error: 'Student was not found.' }); return; }
  response.json(qr);
}
export async function regenerateQrController(request: Request, response: Response) {
  const id = parseId(request.params.id, response); if (!id) return;
  const qr = await getStudentQr(id, true);
  if (!qr) { response.status(404).json({ error: 'Student was not found.' }); return; }
  response.status(201).json(qr);
}
