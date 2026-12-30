import { GraphQLInterfaceType, GraphQLObjectType, isObjectType } from 'graphql';

import { fieldComment, typeComment } from '../common/comment';
import { RenderContext } from '../common/RenderContext';
import { renderTyping } from '../common/renderTyping';
import { sortKeys } from '../common/support';

const INDENTATION = '    ';

export function objectType(type: GraphQLObjectType | GraphQLInterfaceType, ctx: RenderContext) {
  let fieldsMap = type.getFields();

  if (ctx.config?.sortProperties) {
    fieldsMap = sortKeys(fieldsMap);
  }

  const fields = Object.keys(fieldsMap).map((fieldName) => fieldsMap[fieldName]);

  if (!ctx.schema) throw new Error('no schema provided');

  const typeNames = isObjectType(type) ? [type.name] : ctx.schema.getPossibleTypes(type).map((t) => t.name);

  let fieldStrings = fields
    .map((f) => {
      return `${fieldComment(f)}${f.name}${renderTyping(f.type, true, true)}`;
    })
    .concat([`__typename: ${typeNames.length > 0 ? typeNames.map((t) => `'${t}'`).join('|') : 'string'}`]);
  // add indentation
  fieldStrings = fieldStrings.map((x) =>
    x
      .split('\n')
      .filter(Boolean)
      .map((l) => INDENTATION + l)
      .join('\n'),
  );

  ctx.addCodeBlock(`${typeComment(type)}export interface ${type.name} {\n${fieldStrings.join('\n')}\n}`);
}
