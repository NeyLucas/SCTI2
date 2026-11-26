import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { RequestHandler, Request, Response, NextFunction } from 'express';
import { prisma } from '../server';

export function sanitizeFilename(rawName: string): string {
  const cleaned = path
    .basename(String(rawName || 'arquivo'))
    .replace(/[\x00-\x1f\x7f<>:"'/\\|?*]+/g, '_')
    .trim();
  return cleaned.slice(0, 180) || 'arquivo';
}

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const brandUploadDir = path.join(__dirname, '../../uploads/brand');
if (!fs.existsSync(brandUploadDir)) {
  fs.mkdirSync(brandUploadDir, { recursive: true });
}

const termsUploadDir = path.join(__dirname, '../../uploads/terms');
if (!fs.existsSync(termsUploadDir)) {
  fs.mkdirSync(termsUploadDir, { recursive: true });
}

const contractsUploadDir = path.join(__dirname, '../../uploads/contracts');
if (!fs.existsSync(contractsUploadDir)) {
  fs.mkdirSync(contractsUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  },
});

const brandStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, brandUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    // Keep it simple: 'logo.png' or 'favicon.ico' etc.
    cb(null, file.fieldname + '-' + Date.now() + ext);
  },
});

const baseUpload = multer({
  storage,
});

const withDynamicLimit = (multerMiddleware: RequestHandler): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    multerMiddleware(req, res, async (err: any) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Erro ao processar arquivo enviado.' });
      }
      
      try {
        const setting = await prisma.appSetting.findUnique({ where: { key: 'UPLOAD_LIMIT_MB' } });
        const limitMb = setting ? parseFloat(setting.value) : 5;
        const limitBytes = limitMb * 1024 * 1024;
        
        let files: Express.Multer.File[] = [];
        if (req.file) files.push(req.file);
        if (req.files) {
          if (Array.isArray(req.files)) {
            files.push(...req.files);
          } else {
            Object.values(req.files).forEach(fArr => files.push(...fArr));
          }
        }
        
        const oversized = files.find(f => f.size > limitBytes);
        if (oversized) {
          // Remover os arquivos recém-criados para não poluir o servidor
          files.forEach(f => {
            if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
          });
          return res.status(400).json({ error: `Arquivo muito grande. O limite máximo permitido pela política é de ${limitMb}MB.` });
        }
        
        next();
      } catch (e) {
        next(e);
      }
    });
  };
};

export const upload = {
  single: (field: string) => withDynamicLimit(baseUpload.single(field)),
  array: (field: string, maxCount?: number) => withDynamicLimit(baseUpload.array(field, maxCount)),
  fields: (fields: multer.Field[]) => withDynamicLimit(baseUpload.fields(fields))
};

const avatarFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimes.includes(file.mimetype.toLowerCase()) && allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Formato de imagem inválido. Apenas JPEG, PNG, WEBP e GIF são permitidos.'));
  }
};

const baseAvatarUpload = multer({
  storage,
  fileFilter: avatarFileFilter,
});

export const avatarUpload = {
  single: (field: string) => withDynamicLimit(baseAvatarUpload.single(field)),
};

export const brandUpload = multer({
  storage: brandStorage,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max for logo/favicon
  },
});

const signedTermStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, termsUploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, 'signed-term-' + uniqueSuffix + ext);
  },
});

const signedTermFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  const allowedExts = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimes.includes(file.mimetype.toLowerCase()) && allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Formato de arquivo inválido. Apenas arquivos PDF e imagens (JPEG, PNG, WEBP) são permitidos.'));
  }
};

const baseSignedTermUpload = multer({
  storage: signedTermStorage,
  fileFilter: signedTermFileFilter,
});

export const signedTermUpload = {
  single: (field: string) => withDynamicLimit(baseSignedTermUpload.single(field)),
};

const contractStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, contractsUploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, 'contract-' + uniqueSuffix + ext);
  },
});

const contractFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedExts = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.webp'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Formato inválido. São permitidos arquivos PDF, Word, Excel e imagens (JPEG, PNG, WEBP).'));
  }
};

const baseContractUpload = multer({
  storage: contractStorage,
  fileFilter: contractFileFilter,
});

export const contractUpload = {
  single: (field: string) => withDynamicLimit(baseContractUpload.single(field)),
};
