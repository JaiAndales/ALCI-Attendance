import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { profilePictureDirectory } from '../config/uploads.js';

function imageExtension(buffer:Buffer):'jpg'|'png'|'webp'|null {
  if(buffer.length>=3&&buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff)return 'jpg';
  if(buffer.length>=8&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';
  if(buffer.length>=12&&buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP')return 'webp';
  return null;
}

export async function uploadProfilePicture(request:Request,response:Response){
  const file=request.file;
  if(!file){response.status(400).json({error:'Choose an image file to upload.'});return;}
  const extension=imageExtension(file.buffer);
  if(!extension){response.status(400).json({error:'Upload a valid JPG, PNG, or WebP image.'});return;}
  await mkdir(profilePictureDirectory,{recursive:true});
  const fileName=`${randomUUID()}.${extension}`;
  await writeFile(`${profilePictureDirectory}/${fileName}`,file.buffer,{flag:'wx'});
  response.status(201).json({url:`/uploads/student-profiles/${fileName}`});
}
