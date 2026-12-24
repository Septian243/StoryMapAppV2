import { Router } from 'express';
import authRouter from './auth.route';
import healthRouter from './health.route';

const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use('/auth', authRouter);

export default apiRouter;
