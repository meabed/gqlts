import { builder } from './builder';
import './mutation/v1-add-user.mutation';
import './mutation/v1-delete-user.mutation';
import './mutation/v1-update-profile-image';
import './query/v1-get-user';
import './query/v1-say-hello.query';
import './subscription/v1-list-users.subscription';

export const appSchema = builder.toSchema();
