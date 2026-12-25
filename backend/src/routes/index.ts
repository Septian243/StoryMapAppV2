import { Router } from 'express';
import authRouter from './auth.route';
import categoryRouter from './category.route';
import healthRouter from './health.route';
import storyRouter from './story.route';

const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/categories', categoryRouter);
apiRouter.use('/stories', storyRouter);

export default apiRouter;
