import app from './app';
import { env } from './config/env';

app.listen(env.PORT, () => {
  console.log(`StoryMapApp backend listening on port ${env.PORT} (${env.NODE_ENV})`);
});
