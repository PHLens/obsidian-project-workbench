"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ResearchWorkbenchPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian19 = require("obsidian");

// src/ui/workbench-view.ts
var import_obsidian15 = require("obsidian");

// src/model/markdown-structure.ts
function scanMarkdownLines(content, frontmatter = true) {
  let offset = 0, fence = "", comment = false, yaml = frontmatter && (content.startsWith("---\n") || content.startsWith("---\r\n"));
  return (content.match(/[^\n]*(?:\n|$)/g) ?? []).filter(Boolean).map((raw, line) => {
    const text = raw.replace(/\r?\n$/, "");
    const marker2 = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
    const outside = !yaml && !fence && !comment;
    const plain = outside && !marker2 && !/^\s*<!--/.test(text);
    if (yaml) {
      if (line > 0 && /^---[ \t]*$/.test(text)) yaml = false;
    } else if (!comment && marker2) {
      if (!fence) fence = marker2[1];
      else if (marker2[1][0] === fence[0] && marker2[1].length >= fence.length && !marker2[2].trim()) fence = "";
    } else if (!fence && (comment || /^\s*<!--/.test(text))) comment = !text.includes("-->");
    const start2 = offset;
    offset += raw.length;
    return { text, raw, start: start2, end: offset, line, plain, outside, openAfter: !!fence || comment || yaml };
  });
}
var markdownHeading = (row) => row.plain ? /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*$/.exec(row.text) : null;
var markdownHeadingText = (match) => match[2].replace(/[ \t]+#+[ \t]*$/, "");
var normalizeMarkdownText = (value) => value.replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*\n)+/, "").replace(/(?:\n[ \t]*)+$/, "");
function nestMarkdownHeadings(value, minimum) {
  const rows = scanMarkdownLines(normalizeMarkdownText(value), false);
  if (rows.at(-1)?.openAfter) throw new Error("\u4EE3\u7801\u5757\u6216\u6CE8\u91CA\u5C1A\u672A\u95ED\u5408\u3002");
  const levels = rows.flatMap((row) => {
    const match = markdownHeading(row);
    return match ? [match[1].length] : [];
  });
  const shift = Math.max(0, minimum - Math.min(minimum, ...levels));
  return rows.map((row) => row.plain ? row.raw.replace(/^( {0,3})(#{1,6})(?=[ \t])/, (_match, spaces, hashes) => spaces + "#".repeat(Math.min(6, hashes.length + shift))) : row.raw).join("");
}
function ownedMarkdownBlock(raw, start2, end2, frontmatter = false) {
  const rows = scanMarkdownLines(raw, frontmatter), starts = rows.filter((row) => row.outside && row.text.trim() === start2), ends = rows.filter((row) => row.outside && row.text.trim() === end2);
  if (!starts.length && !ends.length) return void 0;
  if (starts.length !== 1 || ends.length !== 1 || starts[0].end > ends[0].start) throw new Error("\u7BA1\u7406\u533A\u5757\u4E0D\u5B8C\u6574\u6216\u91CD\u590D\uFF0C\u8BF7\u5148\u68C0\u67E5\u539F\u6587\u3002");
  return { start: starts[0].start, end: ends[0].end, body: raw.slice(starts[0].end, ends[0].start) };
}
function readMarkdownFields(raw, level, labels2) {
  const rows = scanMarkdownLines(raw, false), result = {};
  for (let index = 0; index < rows.length; index++) {
    const match = markdownHeading(rows[index]);
    if (!match || match[1].length !== level) continue;
    const key = labels2.find(([, label]) => label === markdownHeadingText(match))?.[0];
    if (!key) continue;
    let end2 = raw.length;
    for (const next of rows.slice(index + 1)) {
      const boundary = markdownHeading(next);
      if (boundary && boundary[1].length <= level) {
        end2 = next.start;
        break;
      }
    }
    result[key] = normalizeMarkdownText(raw.slice(rows[index].end, end2));
  }
  return result;
}

// src/model/validation-plan.ts
var VALIDATION_FIELDS = [["claim", "\u5F85\u68C0\u9A8C\u5224\u65AD"], ["why", "\u4E3A\u4EC0\u4E48\u505A"], ["method", "\u600E\u6837\u9A8C\u8BC1"], ["criteria", "\u5224\u65AD\u6807\u51C6"]];
var start = "<!-- workbench-validation-plan -->";
var end = "<!-- /workbench-validation-plan -->";
function readValidationPlan(raw) {
  try {
    const block2 = ownedMarkdownBlock(raw, start, end, true);
    return block2 ? readMarkdownFields(block2.body, 3, VALIDATION_FIELDS) : {};
  } catch {
    return {};
  }
}
function writeValidationPlan(raw, plan) {
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const text = [start, "", ...VALIDATION_FIELDS.flatMap(([key, label]) => plan[key]?.trim() ? ["### " + label, "", nestMarkdownHeadings(plan[key], 4), ""] : []), end, ""].join("\n").replace(/\r?\n/g, eol);
  const block2 = ownedMarkdownBlock(raw, start, end, true);
  if (block2) return raw.slice(0, block2.start) + text + raw.slice(block2.end);
  const rows = scanMarkdownLines(raw), section = rows.findIndex((row) => {
    const match = markdownHeading(row);
    return match?.[1].length === 2 && ["Validation Plan", "\u9A8C\u8BC1\u8BA1\u5212"].includes(markdownHeadingText(match));
  });
  let offset = raw.length, heading = "## Validation Plan" + eol + eol;
  if (section >= 0) {
    heading = "";
    offset = rows.slice(section + 1).find((row) => {
      const match = markdownHeading(row);
      return match && match[1].length <= 2;
    })?.start ?? raw.length;
  } else offset = rows.find((row) => {
    const match = markdownHeading(row);
    return match?.[1].length === 2 && ["Next Step", "Next Steps", "\u4E0B\u4E00\u6B65", "Records", "Reference"].includes(markdownHeadingText(match));
  })?.start ?? raw.length;
  if (rows.filter((row) => row.end <= offset).at(-1)?.openAfter) throw new Error("\u539F\u6587\u5B58\u5728\u672A\u95ED\u5408\u7684\u4EE3\u7801\u5757\u6216\u6CE8\u91CA\u3002");
  const before = raw.slice(0, offset);
  return before + (before.endsWith(eol + eol) ? "" : eol + eol) + heading + text + eol + raw.slice(offset);
}

// node_modules/yaml/browser/dist/nodes/identity.js
var ALIAS = Symbol.for("yaml.alias");
var DOC = Symbol.for("yaml.document");
var MAP = Symbol.for("yaml.map");
var PAIR = Symbol.for("yaml.pair");
var SCALAR = Symbol.for("yaml.scalar");
var SEQ = Symbol.for("yaml.seq");
var NODE_TYPE = Symbol.for("yaml.node.type");
var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
function isCollection(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case MAP:
      case SEQ:
        return true;
    }
  return false;
}
function isNode(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case ALIAS:
      case MAP:
      case SCALAR:
      case SEQ:
        return true;
    }
  return false;
}
var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;

// node_modules/yaml/browser/dist/visit.js
var BREAK = Symbol("break visit");
var SKIP = Symbol("skip children");
var REMOVE = Symbol("remove node");
function visit(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    visit_(null, node, visitor_, Object.freeze([]));
}
visit.BREAK = BREAK;
visit.SKIP = SKIP;
visit.REMOVE = REMOVE;
function visit_(key, node, visitor, path) {
  const ctrl = callVisitor(key, node, visitor, path);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path, ctrl);
    return visit_(key, ctrl, visitor, path);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path = Object.freeze(path.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = visit_(i, node.items[i], visitor, path);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path = Object.freeze(path.concat(node));
      const ck = visit_("key", node.key, visitor, path);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = visit_("value", node.value, visitor, path);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
async function visitAsync(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    await visitAsync_(null, node, visitor_, Object.freeze([]));
}
visitAsync.BREAK = BREAK;
visitAsync.SKIP = SKIP;
visitAsync.REMOVE = REMOVE;
async function visitAsync_(key, node, visitor, path) {
  const ctrl = await callVisitor(key, node, visitor, path);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path, ctrl);
    return visitAsync_(key, ctrl, visitor, path);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path = Object.freeze(path.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = await visitAsync_(i, node.items[i], visitor, path);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path = Object.freeze(path.concat(node));
      const ck = await visitAsync_("key", node.key, visitor, path);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = await visitAsync_("value", node.value, visitor, path);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
function initVisitor(visitor) {
  if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
    return Object.assign({
      Alias: visitor.Node,
      Map: visitor.Node,
      Scalar: visitor.Node,
      Seq: visitor.Node
    }, visitor.Value && {
      Map: visitor.Value,
      Scalar: visitor.Value,
      Seq: visitor.Value
    }, visitor.Collection && {
      Map: visitor.Collection,
      Seq: visitor.Collection
    }, visitor);
  }
  return visitor;
}
function callVisitor(key, node, visitor, path) {
  if (typeof visitor === "function")
    return visitor(key, node, path);
  if (isMap(node))
    return visitor.Map?.(key, node, path);
  if (isSeq(node))
    return visitor.Seq?.(key, node, path);
  if (isPair(node))
    return visitor.Pair?.(key, node, path);
  if (isScalar(node))
    return visitor.Scalar?.(key, node, path);
  if (isAlias(node))
    return visitor.Alias?.(key, node, path);
  return void 0;
}
function replaceNode(key, path, node) {
  const parent = path[path.length - 1];
  if (isCollection(parent)) {
    parent.items[key] = node;
  } else if (isPair(parent)) {
    if (key === "key")
      parent.key = node;
    else
      parent.value = node;
  } else if (isDocument(parent)) {
    parent.contents = node;
  } else {
    const pt = isAlias(parent) ? "alias" : "scalar";
    throw new Error(`Cannot replace node with ${pt} parent`);
  }
}

// node_modules/yaml/browser/dist/doc/directives.js
var escapeChars = {
  "!": "%21",
  ",": "%2C",
  "[": "%5B",
  "]": "%5D",
  "{": "%7B",
  "}": "%7D"
};
var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
var Directives = class _Directives {
  constructor(yaml, tags) {
    this.docStart = null;
    this.docEnd = false;
    this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
    this.tags = Object.assign({}, _Directives.defaultTags, tags);
  }
  clone() {
    const copy = new _Directives(this.yaml, this.tags);
    copy.docStart = this.docStart;
    return copy;
  }
  /**
   * During parsing, get a Directives instance for the current document and
   * update the stream state according to the current version's spec.
   */
  atDocument() {
    const res = new _Directives(this.yaml, this.tags);
    switch (this.yaml.version) {
      case "1.1":
        this.atNextDocument = true;
        break;
      case "1.2":
        this.atNextDocument = false;
        this.yaml = {
          explicit: _Directives.defaultYaml.explicit,
          version: "1.2"
        };
        this.tags = Object.assign({}, _Directives.defaultTags);
        break;
    }
    return res;
  }
  /**
   * @param onError - May be called even if the action was successful
   * @returns `true` on success
   */
  add(line, onError) {
    if (this.atNextDocument) {
      this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
      this.tags = Object.assign({}, _Directives.defaultTags);
      this.atNextDocument = false;
    }
    const parts2 = line.trim().split(/[ \t]+/);
    const name = parts2.shift();
    switch (name) {
      case "%TAG": {
        if (parts2.length !== 2) {
          onError(0, "%TAG directive should contain exactly two parts");
          if (parts2.length < 2)
            return false;
        }
        const [handle, prefix] = parts2;
        this.tags[handle] = prefix;
        return true;
      }
      case "%YAML": {
        this.yaml.explicit = true;
        if (parts2.length !== 1) {
          onError(0, "%YAML directive should contain exactly one part");
          return false;
        }
        const [version] = parts2;
        if (version === "1.1" || version === "1.2") {
          this.yaml.version = version;
          return true;
        } else {
          const isValid = /^\d+\.\d+$/.test(version);
          onError(6, `Unsupported YAML version ${version}`, isValid);
          return false;
        }
      }
      default:
        onError(0, `Unknown directive ${name}`, true);
        return false;
    }
  }
  /**
   * Resolves a tag, matching handles to those defined in %TAG directives.
   *
   * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
   *   `'!local'` tag, or `null` if unresolvable.
   */
  tagName(source2, onError) {
    if (source2 === "!")
      return "!";
    if (source2[0] !== "!") {
      onError(`Not a valid tag: ${source2}`);
      return null;
    }
    if (source2[1] === "<") {
      const verbatim = source2.slice(2, -1);
      if (verbatim === "!" || verbatim === "!!") {
        onError(`Verbatim tags aren't resolved, so ${source2} is invalid.`);
        return null;
      }
      if (source2[source2.length - 1] !== ">")
        onError("Verbatim tags must end with a >");
      return verbatim;
    }
    const [, handle, suffix] = source2.match(/^(.*!)([^!]*)$/s);
    if (!suffix)
      onError(`The ${source2} tag has no suffix`);
    const prefix = this.tags[handle];
    if (prefix) {
      try {
        return prefix + decodeURIComponent(suffix);
      } catch (error) {
        onError(String(error));
        return null;
      }
    }
    if (handle === "!")
      return source2;
    onError(`Could not resolve tag: ${source2}`);
    return null;
  }
  /**
   * Given a fully resolved tag, returns its printable string form,
   * taking into account current tag prefixes and defaults.
   */
  tagString(tag) {
    for (const [handle, prefix] of Object.entries(this.tags)) {
      if (tag.startsWith(prefix))
        return handle + escapeTagName(tag.substring(prefix.length));
    }
    return tag[0] === "!" ? tag : `!<${tag}>`;
  }
  toString(doc) {
    const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
    const tagEntries = Object.entries(this.tags);
    let tagNames;
    if (doc && tagEntries.length > 0 && isNode(doc.contents)) {
      const tags = {};
      visit(doc.contents, (_key, node) => {
        if (isNode(node) && node.tag)
          tags[node.tag] = true;
      });
      tagNames = Object.keys(tags);
    } else
      tagNames = [];
    for (const [handle, prefix] of tagEntries) {
      if (handle === "!!" && prefix === "tag:yaml.org,2002:")
        continue;
      if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
        lines.push(`%TAG ${handle} ${prefix}`);
    }
    return lines.join("\n");
  }
};
Directives.defaultYaml = { explicit: false, version: "1.2" };
Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };

// node_modules/yaml/browser/dist/doc/anchors.js
function anchorIsValid(anchor) {
  if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
    const sa = JSON.stringify(anchor);
    const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
    throw new Error(msg);
  }
  return true;
}
function anchorNames(root) {
  const anchors = /* @__PURE__ */ new Set();
  visit(root, {
    Value(_key, node) {
      if (node.anchor)
        anchors.add(node.anchor);
    }
  });
  return anchors;
}
function findNewAnchor(prefix, exclude) {
  for (let i = 1; true; ++i) {
    const name = `${prefix}${i}`;
    if (!exclude.has(name))
      return name;
  }
}
function createNodeAnchors(doc, prefix) {
  const aliasObjects = [];
  const sourceObjects = /* @__PURE__ */ new Map();
  let prevAnchors = null;
  return {
    onAnchor: (source2) => {
      aliasObjects.push(source2);
      prevAnchors ?? (prevAnchors = anchorNames(doc));
      const anchor = findNewAnchor(prefix, prevAnchors);
      prevAnchors.add(anchor);
      return anchor;
    },
    /**
     * With circular references, the source node is only resolved after all
     * of its child nodes are. This is why anchors are set only after all of
     * the nodes have been created.
     */
    setAnchors: () => {
      for (const source2 of aliasObjects) {
        const ref = sourceObjects.get(source2);
        if (typeof ref === "object" && ref.anchor && (isScalar(ref.node) || isCollection(ref.node))) {
          ref.node.anchor = ref.anchor;
        } else {
          const error = new Error("Failed to resolve repeated object (this should not happen)");
          error.source = source2;
          throw error;
        }
      }
    },
    sourceObjects
  };
}

// node_modules/yaml/browser/dist/doc/applyReviver.js
function applyReviver(reviver, obj, key, val) {
  if (val && typeof val === "object") {
    if (Array.isArray(val)) {
      for (let i = 0, len = val.length; i < len; ++i) {
        const v0 = val[i];
        const v1 = applyReviver(reviver, val, String(i), v0);
        if (v1 === void 0)
          delete val[i];
        else if (v1 !== v0)
          val[i] = v1;
      }
    } else if (val instanceof Map) {
      for (const k of Array.from(val.keys())) {
        const v0 = val.get(k);
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          val.delete(k);
        else if (v1 !== v0)
          val.set(k, v1);
      }
    } else if (val instanceof Set) {
      for (const v0 of Array.from(val)) {
        const v1 = applyReviver(reviver, val, v0, v0);
        if (v1 === void 0)
          val.delete(v0);
        else if (v1 !== v0) {
          val.delete(v0);
          val.add(v1);
        }
      }
    } else {
      for (const [k, v0] of Object.entries(val)) {
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          delete val[k];
        else if (v1 !== v0)
          val[k] = v1;
      }
    }
  }
  return reviver.call(obj, key, val);
}

// node_modules/yaml/browser/dist/nodes/toJS.js
function toJS(value, arg, ctx) {
  if (Array.isArray(value))
    return value.map((v, i) => toJS(v, String(i), ctx));
  if (value && typeof value.toJSON === "function") {
    if (!ctx || !hasAnchor(value))
      return value.toJSON(arg, ctx);
    const data = { aliasCount: 0, count: 1, res: void 0 };
    ctx.anchors.set(value, data);
    ctx.onCreate = (res2) => {
      data.res = res2;
      delete ctx.onCreate;
    };
    const res = value.toJSON(arg, ctx);
    if (ctx.onCreate)
      ctx.onCreate(res);
    return res;
  }
  if (typeof value === "bigint" && !ctx?.keep)
    return Number(value);
  return value;
}

// node_modules/yaml/browser/dist/nodes/Node.js
var NodeBase = class {
  constructor(type) {
    Object.defineProperty(this, NODE_TYPE, { value: type });
  }
  /** Create a copy of this node.  */
  clone() {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** A plain JavaScript representation of this node. */
  toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    if (!isDocument(doc))
      throw new TypeError("A document argument is required");
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc,
      keep: true,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this, "", ctx);
    if (typeof onAnchor === "function")
      for (const { count, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
};

// node_modules/yaml/browser/dist/nodes/Alias.js
var Alias = class extends NodeBase {
  constructor(source2) {
    super(ALIAS);
    this.source = source2;
    Object.defineProperty(this, "tag", {
      set() {
        throw new Error("Alias nodes cannot have tags");
      }
    });
  }
  /**
   * Resolve the value of this alias within `doc`, finding the last
   * instance of the `source` anchor before this node.
   */
  resolve(doc, ctx) {
    if (ctx?.maxAliasCount === 0)
      throw new ReferenceError("Alias resolution is disabled");
    let nodes;
    if (ctx?.aliasResolveCache) {
      nodes = ctx.aliasResolveCache;
    } else {
      nodes = [];
      visit(doc, {
        Node: (_key, node) => {
          if (isAlias(node) || hasAnchor(node))
            nodes.push(node);
        }
      });
      if (ctx)
        ctx.aliasResolveCache = nodes;
    }
    let found = void 0;
    for (const node of nodes) {
      if (node === this)
        break;
      if (node.anchor === this.source)
        found = node;
    }
    if (found && ctx) {
      const { anchors, doc: doc2, maxAliasCount } = ctx;
      let data = anchors.get(found);
      if (!data) {
        toJS(found, null, ctx);
        data = anchors.get(found);
      }
      if (data?.res === void 0) {
        const msg = "This should not happen: Alias anchor was not resolved?";
        throw new ReferenceError(msg);
      }
      if (maxAliasCount >= 0) {
        data.count += 1;
        if (data.aliasCount === 0)
          data.aliasCount = getAliasCount(doc2, found, anchors);
        if (data.count * data.aliasCount > maxAliasCount) {
          const msg = "Excessive alias count indicates a resource exhaustion attack";
          throw new ReferenceError(msg);
        }
      }
    }
    return found;
  }
  toJSON(_arg, ctx) {
    if (!ctx)
      return { source: this.source };
    const source2 = this.resolve(ctx.doc, ctx);
    if (!source2) {
      const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
      throw new ReferenceError(msg);
    }
    return ctx.anchors.get(source2).res;
  }
  toString(ctx, _onComment, _onChompKeep) {
    const src = `*${this.source}`;
    if (ctx) {
      anchorIsValid(this.source);
      if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new Error(msg);
      }
      if (ctx.implicitKey)
        return `${src} `;
    }
    return src;
  }
};
function getAliasCount(doc, node, anchors) {
  if (isAlias(node)) {
    const source2 = node.resolve(doc);
    const anchor = anchors && source2 && anchors.get(source2);
    return anchor ? anchor.count * anchor.aliasCount : 0;
  } else if (isCollection(node)) {
    let count = 0;
    for (const item of node.items) {
      const c = getAliasCount(doc, item, anchors);
      if (c > count)
        count = c;
    }
    return count;
  } else if (isPair(node)) {
    const kc = getAliasCount(doc, node.key, anchors);
    const vc = getAliasCount(doc, node.value, anchors);
    return Math.max(kc, vc);
  }
  return 1;
}

// node_modules/yaml/browser/dist/nodes/Scalar.js
var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
var Scalar = class extends NodeBase {
  constructor(value) {
    super(SCALAR);
    this.value = value;
  }
  toJSON(arg, ctx) {
    return ctx?.keep ? this.value : toJS(this.value, arg, ctx);
  }
  toString() {
    return String(this.value);
  }
};
Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
Scalar.PLAIN = "PLAIN";
Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";

// node_modules/yaml/browser/dist/doc/createNode.js
var defaultTagPrefix = "tag:yaml.org,2002:";
function findTagObject(value, tagName, tags) {
  if (tagName) {
    const match = tags.filter((t) => t.tag === tagName);
    const tagObj = match.find((t) => !t.format) ?? match[0];
    if (!tagObj)
      throw new Error(`Tag ${tagName} not found`);
    return tagObj;
  }
  return tags.find((t) => t.identify?.(value) && !t.format);
}
function createNode(value, tagName, ctx) {
  if (isDocument(value))
    value = value.contents;
  if (isNode(value))
    return value;
  if (isPair(value)) {
    const map2 = ctx.schema[MAP].createNode?.(ctx.schema, null, ctx);
    map2.items.push(value);
    return map2;
  }
  if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
    value = value.valueOf();
  }
  const { aliasDuplicateObjects, onAnchor, onTagObj, schema: schema4, sourceObjects } = ctx;
  let ref = void 0;
  if (aliasDuplicateObjects && value && typeof value === "object") {
    ref = sourceObjects.get(value);
    if (ref) {
      ref.anchor ?? (ref.anchor = onAnchor(value));
      return new Alias(ref.anchor);
    } else {
      ref = { anchor: null, node: null };
      sourceObjects.set(value, ref);
    }
  }
  if (tagName?.startsWith("!!"))
    tagName = defaultTagPrefix + tagName.slice(2);
  let tagObj = findTagObject(value, tagName, schema4.tags);
  if (!tagObj) {
    if (value && typeof value.toJSON === "function") {
      value = value.toJSON();
    }
    if (!value || typeof value !== "object") {
      const node2 = new Scalar(value);
      if (ref)
        ref.node = node2;
      return node2;
    }
    tagObj = value instanceof Map ? schema4[MAP] : Symbol.iterator in Object(value) ? schema4[SEQ] : schema4[MAP];
  }
  if (onTagObj) {
    onTagObj(tagObj);
    delete ctx.onTagObj;
  }
  const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar(value);
  if (tagName)
    node.tag = tagName;
  else if (!tagObj.default)
    node.tag = tagObj.tag;
  if (ref)
    ref.node = node;
  return node;
}

// node_modules/yaml/browser/dist/nodes/Collection.js
function collectionFromPath(schema4, path, value) {
  let v = value;
  for (let i = path.length - 1; i >= 0; --i) {
    const k = path[i];
    if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
      const a = [];
      a[k] = v;
      v = a;
    } else {
      v = /* @__PURE__ */ new Map([[k, v]]);
    }
  }
  return createNode(v, void 0, {
    aliasDuplicateObjects: false,
    keepUndefined: false,
    onAnchor: () => {
      throw new Error("This should not happen, please report a bug.");
    },
    schema: schema4,
    sourceObjects: /* @__PURE__ */ new Map()
  });
}
var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
var Collection = class extends NodeBase {
  constructor(type, schema4) {
    super(type);
    Object.defineProperty(this, "schema", {
      value: schema4,
      configurable: true,
      enumerable: false,
      writable: true
    });
  }
  /**
   * Create a copy of this collection.
   *
   * @param schema - If defined, overwrites the original's schema
   */
  clone(schema4) {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (schema4)
      copy.schema = schema4;
    copy.items = copy.items.map((it) => isNode(it) || isPair(it) ? it.clone(schema4) : it);
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /**
   * Adds a value to the collection. For `!!map` and `!!omap` the value must
   * be a Pair instance or a `{ key, value }` object, which may not have a key
   * that already exists in the map.
   */
  addIn(path, value) {
    if (isEmptyPath(path))
      this.add(value);
    else {
      const [key, ...rest] = path;
      const node = this.get(key, true);
      if (isCollection(node))
        node.addIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
  /**
   * Removes a value from the collection.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path) {
    const [key, ...rest] = path;
    if (rest.length === 0)
      return this.delete(key);
    const node = this.get(key, true);
    if (isCollection(node))
      return node.deleteIn(rest);
    else
      throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path, keepScalar) {
    const [key, ...rest] = path;
    const node = this.get(key, true);
    if (rest.length === 0)
      return !keepScalar && isScalar(node) ? node.value : node;
    else
      return isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
  }
  hasAllNullValues(allowScalar) {
    return this.items.every((node) => {
      if (!isPair(node))
        return false;
      const n = node.value;
      return n == null || allowScalar && isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
    });
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   */
  hasIn(path) {
    const [key, ...rest] = path;
    if (rest.length === 0)
      return this.has(key);
    const node = this.get(key, true);
    return isCollection(node) ? node.hasIn(rest) : false;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path, value) {
    const [key, ...rest] = path;
    if (rest.length === 0) {
      this.set(key, value);
    } else {
      const node = this.get(key, true);
      if (isCollection(node))
        node.setIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyComment.js
var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
function indentComment(comment, indent) {
  if (/^\n+$/.test(comment))
    return comment.substring(1);
  return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
}
var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;

// node_modules/yaml/browser/dist/stringify/foldFlowLines.js
var FOLD_FLOW = "flow";
var FOLD_BLOCK = "block";
var FOLD_QUOTED = "quoted";
function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
  if (!lineWidth || lineWidth < 0)
    return text;
  if (lineWidth < minContentWidth)
    minContentWidth = 0;
  const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
  if (text.length <= endStep)
    return text;
  const folds = [];
  const escapedFolds = {};
  let end2 = lineWidth - indent.length;
  if (typeof indentAtStart === "number") {
    if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
      folds.push(0);
    else
      end2 = lineWidth - indentAtStart;
  }
  let split = void 0;
  let prev = void 0;
  let overflow = false;
  let i = -1;
  let escStart = -1;
  let escEnd = -1;
  if (mode === FOLD_BLOCK) {
    i = consumeMoreIndentedLines(text, i, indent.length);
    if (i !== -1)
      end2 = i + endStep;
  }
  for (let ch; ch = text[i += 1]; ) {
    if (mode === FOLD_QUOTED && ch === "\\") {
      escStart = i;
      switch (text[i + 1]) {
        case "x":
          i += 3;
          break;
        case "u":
          i += 5;
          break;
        case "U":
          i += 9;
          break;
        default:
          i += 1;
      }
      escEnd = i;
    }
    if (ch === "\n") {
      if (mode === FOLD_BLOCK)
        i = consumeMoreIndentedLines(text, i, indent.length);
      end2 = i + indent.length + endStep;
      split = void 0;
    } else {
      if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
        const next = text[i + 1];
        if (next && next !== " " && next !== "\n" && next !== "	")
          split = i;
      }
      if (i >= end2) {
        if (split) {
          folds.push(split);
          end2 = split + endStep;
          split = void 0;
        } else if (mode === FOLD_QUOTED) {
          while (prev === " " || prev === "	") {
            prev = ch;
            ch = text[i += 1];
            overflow = true;
          }
          const j = i > escEnd + 1 ? i - 2 : escStart - 1;
          if (escapedFolds[j])
            return text;
          folds.push(j);
          escapedFolds[j] = true;
          end2 = j + endStep;
          split = void 0;
        } else {
          overflow = true;
        }
      }
    }
    prev = ch;
  }
  if (overflow && onOverflow)
    onOverflow();
  if (folds.length === 0)
    return text;
  if (onFold)
    onFold();
  let res = text.slice(0, folds[0]);
  for (let i2 = 0; i2 < folds.length; ++i2) {
    const fold = folds[i2];
    const end3 = folds[i2 + 1] || text.length;
    if (fold === 0)
      res = `
${indent}${text.slice(0, end3)}`;
    else {
      if (mode === FOLD_QUOTED && escapedFolds[fold])
        res += `${text[fold]}\\`;
      res += `
${indent}${text.slice(fold + 1, end3)}`;
    }
  }
  return res;
}
function consumeMoreIndentedLines(text, i, indent) {
  let end2 = i;
  let start2 = i + 1;
  let ch = text[start2];
  while (ch === " " || ch === "	") {
    if (i < start2 + indent) {
      ch = text[++i];
    } else {
      do {
        ch = text[++i];
      } while (ch && ch !== "\n");
      end2 = i;
      start2 = i + 1;
      ch = text[start2];
    }
  }
  return end2;
}

// node_modules/yaml/browser/dist/stringify/stringifyString.js
var getFoldOptions = (ctx, isBlock2) => ({
  indentAtStart: isBlock2 ? ctx.indent.length : ctx.indentAtStart,
  lineWidth: ctx.options.lineWidth,
  minContentWidth: ctx.options.minContentWidth
});
var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
function lineLengthOverLimit(str, lineWidth, indentLength) {
  if (!lineWidth || lineWidth < 0)
    return false;
  const limit = lineWidth - indentLength;
  const strLen = str.length;
  if (strLen <= limit)
    return false;
  for (let i = 0, start2 = 0; i < strLen; ++i) {
    if (str[i] === "\n") {
      if (i - start2 > limit)
        return true;
      start2 = i + 1;
      if (strLen - start2 <= limit)
        return false;
    }
  }
  return true;
}
function doubleQuotedString(value, ctx) {
  const json = JSON.stringify(value);
  if (ctx.options.doubleQuotedAsJSON)
    return json;
  const { implicitKey } = ctx;
  const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  let str = "";
  let start2 = 0;
  for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
    if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
      str += json.slice(start2, i) + "\\ ";
      i += 1;
      start2 = i;
      ch = "\\";
    }
    if (ch === "\\")
      switch (json[i + 1]) {
        case "u":
          {
            str += json.slice(start2, i);
            const code = json.substr(i + 2, 4);
            switch (code) {
              case "0000":
                str += "\\0";
                break;
              case "0007":
                str += "\\a";
                break;
              case "000b":
                str += "\\v";
                break;
              case "001b":
                str += "\\e";
                break;
              case "0085":
                str += "\\N";
                break;
              case "00a0":
                str += "\\_";
                break;
              case "2028":
                str += "\\L";
                break;
              case "2029":
                str += "\\P";
                break;
              default:
                if (code.substr(0, 2) === "00")
                  str += "\\x" + code.substr(2);
                else
                  str += json.substr(i, 6);
            }
            i += 5;
            start2 = i + 1;
          }
          break;
        case "n":
          if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
            i += 1;
          } else {
            str += json.slice(start2, i) + "\n\n";
            while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
              str += "\n";
              i += 2;
            }
            str += indent;
            if (json[i + 2] === " ")
              str += "\\";
            i += 1;
            start2 = i + 1;
          }
          break;
        default:
          i += 1;
      }
  }
  str = start2 ? str + json.slice(start2) : json;
  return implicitKey ? str : foldFlowLines(str, indent, FOLD_QUOTED, getFoldOptions(ctx, false));
}
function singleQuotedString(value, ctx) {
  if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
    return doubleQuotedString(value, ctx);
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
  return ctx.implicitKey ? res : foldFlowLines(res, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function quotedString(value, ctx) {
  const { singleQuote } = ctx.options;
  let qs;
  if (singleQuote === false)
    qs = doubleQuotedString;
  else {
    const hasDouble = value.includes('"');
    const hasSingle = value.includes("'");
    if (hasDouble && !hasSingle)
      qs = singleQuotedString;
    else if (hasSingle && !hasDouble)
      qs = doubleQuotedString;
    else
      qs = singleQuote ? singleQuotedString : doubleQuotedString;
  }
  return qs(value, ctx);
}
var blockEndNewlines;
try {
  blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
  blockEndNewlines = /\n+(?!\n|$)/g;
}
function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
  const { blockQuote, commentString, lineWidth } = ctx.options;
  if (!blockQuote || /\n[\t ]+$/.test(value)) {
    return quotedString(value, ctx);
  }
  const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
  const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.BLOCK_FOLDED ? false : type === Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
  if (!value)
    return literal ? "|\n" : ">\n";
  let chomp;
  let endStart;
  for (endStart = value.length; endStart > 0; --endStart) {
    const ch = value[endStart - 1];
    if (ch !== "\n" && ch !== "	" && ch !== " ")
      break;
  }
  let end2 = value.substring(endStart);
  const endNlPos = end2.indexOf("\n");
  if (endNlPos === -1) {
    chomp = "-";
  } else if (value === end2 || endNlPos !== end2.length - 1) {
    chomp = "+";
    if (onChompKeep)
      onChompKeep();
  } else {
    chomp = "";
  }
  if (end2) {
    value = value.slice(0, -end2.length);
    if (end2[end2.length - 1] === "\n")
      end2 = end2.slice(0, -1);
    end2 = end2.replace(blockEndNewlines, `$&${indent}`);
  }
  let startWithSpace = false;
  let startEnd;
  let startNlPos = -1;
  for (startEnd = 0; startEnd < value.length; ++startEnd) {
    const ch = value[startEnd];
    if (ch === " ")
      startWithSpace = true;
    else if (ch === "\n")
      startNlPos = startEnd;
    else
      break;
  }
  let start2 = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
  if (start2) {
    value = value.substring(start2.length);
    start2 = start2.replace(/\n+/g, `$&${indent}`);
  }
  const indentSize = indent ? "2" : "1";
  let header = (startWithSpace ? indentSize : "") + chomp;
  if (comment) {
    header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
    if (onComment)
      onComment();
  }
  if (!literal) {
    const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
    let literalFallback = false;
    const foldOptions = getFoldOptions(ctx, true);
    if (blockQuote !== "folded" && type !== Scalar.BLOCK_FOLDED) {
      foldOptions.onOverflow = () => {
        literalFallback = true;
      };
    }
    const body = foldFlowLines(`${start2}${foldedValue}${end2}`, indent, FOLD_BLOCK, foldOptions);
    if (!literalFallback)
      return `>${header}
${indent}${body}`;
  }
  value = value.replace(/\n+/g, `$&${indent}`);
  return `|${header}
${indent}${start2}${value}${end2}`;
}
function plainString(item, ctx, onComment, onChompKeep) {
  const { type, value } = item;
  const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
  if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
    return quotedString(value, ctx);
  }
  if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
    return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
  }
  if (!implicitKey && !inFlow && type !== Scalar.PLAIN && value.includes("\n")) {
    return blockString(item, ctx, onComment, onChompKeep);
  }
  if (containsDocumentMarker(value)) {
    if (indent === "") {
      ctx.forceBlockIndent = true;
      return blockString(item, ctx, onComment, onChompKeep);
    } else if (implicitKey && indent === indentStep) {
      return quotedString(value, ctx);
    }
  }
  const str = value.replace(/\n+/g, `$&
${indent}`);
  if (actualString) {
    const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
    const { compat, tags } = ctx.doc.schema;
    if (tags.some(test) || compat?.some(test))
      return quotedString(value, ctx);
  }
  return implicitKey ? str : foldFlowLines(str, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function stringifyString(item, ctx, onComment, onChompKeep) {
  const { implicitKey, inFlow } = ctx;
  const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
  let { type } = item;
  if (type !== Scalar.QUOTE_DOUBLE) {
    if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
      type = Scalar.QUOTE_DOUBLE;
  }
  const _stringify = (_type) => {
    switch (_type) {
      case Scalar.BLOCK_FOLDED:
      case Scalar.BLOCK_LITERAL:
        return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
      case Scalar.QUOTE_DOUBLE:
        return doubleQuotedString(ss.value, ctx);
      case Scalar.QUOTE_SINGLE:
        return singleQuotedString(ss.value, ctx);
      case Scalar.PLAIN:
        return plainString(ss, ctx, onComment, onChompKeep);
      default:
        return null;
    }
  };
  let res = _stringify(type);
  if (res === null) {
    const { defaultKeyType, defaultStringType } = ctx.options;
    const t = implicitKey && defaultKeyType || defaultStringType;
    res = _stringify(t);
    if (res === null)
      throw new Error(`Unsupported default string type ${t}`);
  }
  return res;
}

// node_modules/yaml/browser/dist/stringify/stringify.js
function createStringifyContext(doc, options) {
  const opt = Object.assign({
    blockQuote: true,
    commentString: stringifyComment,
    defaultKeyType: null,
    defaultStringType: "PLAIN",
    directives: null,
    doubleQuotedAsJSON: false,
    doubleQuotedMinMultiLineLength: 40,
    falseStr: "false",
    flowCollectionPadding: true,
    indentSeq: true,
    lineWidth: 80,
    minContentWidth: 20,
    nullStr: "null",
    simpleKeys: false,
    singleQuote: null,
    trailingComma: false,
    trueStr: "true",
    verifyAliasOrder: true
  }, doc.schema.toStringOptions, options);
  let inFlow;
  switch (opt.collectionStyle) {
    case "block":
      inFlow = false;
      break;
    case "flow":
      inFlow = true;
      break;
    default:
      inFlow = null;
  }
  return {
    anchors: /* @__PURE__ */ new Set(),
    doc,
    flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
    indent: "",
    indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
    inFlow,
    options: opt
  };
}
function getTagObject(tags, item) {
  if (item.tag) {
    const match = tags.filter((t) => t.tag === item.tag);
    if (match.length > 0)
      return match.find((t) => t.format === item.format) ?? match[0];
  }
  let tagObj = void 0;
  let obj;
  if (isScalar(item)) {
    obj = item.value;
    let match = tags.filter((t) => t.identify?.(obj));
    if (match.length > 1) {
      const testMatch = match.filter((t) => t.test);
      if (testMatch.length > 0)
        match = testMatch;
    }
    tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
  } else {
    obj = item;
    tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
  }
  if (!tagObj) {
    const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
    throw new Error(`Tag not resolved for ${name} value`);
  }
  return tagObj;
}
function stringifyProps(node, tagObj, { anchors, doc }) {
  if (!doc.directives)
    return "";
  const props = [];
  const anchor = (isScalar(node) || isCollection(node)) && node.anchor;
  if (anchor && anchorIsValid(anchor)) {
    anchors.add(anchor);
    props.push(`&${anchor}`);
  }
  const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
  if (tag)
    props.push(doc.directives.tagString(tag));
  return props.join(" ");
}
function stringify(item, ctx, onComment, onChompKeep) {
  if (isPair(item))
    return item.toString(ctx, onComment, onChompKeep);
  if (isAlias(item)) {
    if (ctx.doc.directives)
      return item.toString(ctx);
    if (ctx.resolvedAliases?.has(item)) {
      throw new TypeError(`Cannot stringify circular structure without alias nodes`);
    } else {
      if (ctx.resolvedAliases)
        ctx.resolvedAliases.add(item);
      else
        ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
      item = item.resolve(ctx.doc);
    }
  }
  let tagObj = void 0;
  const node = isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
  tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
  const props = stringifyProps(node, tagObj, ctx);
  if (props.length > 0)
    ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
  const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : isScalar(node) ? stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
  if (!props)
    return str;
  return isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
}

// node_modules/yaml/browser/dist/stringify/stringifyPair.js
function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
  const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
  let keyComment = isNode(key) && key.comment || null;
  if (simpleKeys) {
    if (keyComment) {
      throw new Error("With simple keys, key nodes cannot have comments");
    }
    if (isCollection(key) || !isNode(key) && typeof key === "object") {
      const msg = "With simple keys, collection cannot be used as a key value";
      throw new Error(msg);
    }
  }
  let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || isCollection(key) || (isScalar(key) ? key.type === Scalar.BLOCK_FOLDED || key.type === Scalar.BLOCK_LITERAL : typeof key === "object"));
  ctx = Object.assign({}, ctx, {
    allNullValues: false,
    implicitKey: !explicitKey && (simpleKeys || !allNullValues),
    indent: indent + indentStep
  });
  let keyCommentDone = false;
  let chompKeep = false;
  let str = stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
  if (!explicitKey && !ctx.inFlow && str.length > 1024) {
    if (simpleKeys)
      throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
    explicitKey = true;
  }
  if (ctx.inFlow) {
    if (allNullValues || value == null) {
      if (keyCommentDone && onComment)
        onComment();
      return str === "" ? "?" : explicitKey ? `? ${str}` : str;
    }
  } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
    str = `? ${str}`;
    if (keyComment && !keyCommentDone) {
      str += lineComment(str, ctx.indent, commentString(keyComment));
    } else if (chompKeep && onChompKeep)
      onChompKeep();
    return str;
  }
  if (keyCommentDone)
    keyComment = null;
  if (explicitKey) {
    if (keyComment)
      str += lineComment(str, ctx.indent, commentString(keyComment));
    str = `? ${str}
${indent}:`;
  } else {
    str = `${str}:`;
    if (keyComment)
      str += lineComment(str, ctx.indent, commentString(keyComment));
  }
  let vsb, vcb, valueComment;
  if (isNode(value)) {
    vsb = !!value.spaceBefore;
    vcb = value.commentBefore;
    valueComment = value.comment;
  } else {
    vsb = false;
    vcb = null;
    valueComment = null;
    if (value && typeof value === "object")
      value = doc.createNode(value);
  }
  ctx.implicitKey = false;
  if (!explicitKey && !keyComment && isScalar(value))
    ctx.indentAtStart = str.length + 1;
  chompKeep = false;
  if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && isSeq(value) && !value.flow && !value.tag && !value.anchor) {
    ctx.indent = ctx.indent.substring(2);
  }
  let valueCommentDone = false;
  const valueStr = stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
  let ws = " ";
  if (keyComment || vsb || vcb) {
    ws = vsb ? "\n" : "";
    if (vcb) {
      const cs = commentString(vcb);
      ws += `
${indentComment(cs, ctx.indent)}`;
    }
    if (valueStr === "" && !ctx.inFlow) {
      if (ws === "\n" && valueComment)
        ws = "\n\n";
    } else {
      ws += `
${ctx.indent}`;
    }
  } else if (!explicitKey && isCollection(value)) {
    const vs0 = valueStr[0];
    const nl0 = valueStr.indexOf("\n");
    const hasNewline = nl0 !== -1;
    const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
    if (hasNewline || !flow) {
      let hasPropsLine = false;
      if (hasNewline && (vs0 === "&" || vs0 === "!")) {
        let sp0 = valueStr.indexOf(" ");
        if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
          sp0 = valueStr.indexOf(" ", sp0 + 1);
        }
        if (sp0 === -1 || nl0 < sp0)
          hasPropsLine = true;
      }
      if (!hasPropsLine)
        ws = `
${ctx.indent}`;
    }
  } else if (valueStr === "" || valueStr[0] === "\n") {
    ws = "";
  }
  str += ws + valueStr;
  if (ctx.inFlow) {
    if (valueCommentDone && onComment)
      onComment();
  } else if (valueComment && !valueCommentDone) {
    str += lineComment(str, ctx.indent, commentString(valueComment));
  } else if (chompKeep && onChompKeep) {
    onChompKeep();
  }
  return str;
}

// node_modules/yaml/browser/dist/log.js
function warn(logLevel, warning) {
  if (logLevel === "debug" || logLevel === "warn") {
    console.warn(warning);
  }
}

// node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var MERGE_KEY = "<<";
var merge = {
  identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
  default: "key",
  tag: "tag:yaml.org,2002:merge",
  test: /^<<$/,
  resolve: () => Object.assign(new Scalar(Symbol(MERGE_KEY)), {
    addToJSMap: addMergeToJSMap
  }),
  stringify: () => MERGE_KEY
};
var isMergeKey = (ctx, key) => (merge.identify(key) || isScalar(key) && (!key.type || key.type === Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
function addMergeToJSMap(ctx, map2, value) {
  const source2 = resolveAliasValue(ctx, value);
  if (isSeq(source2))
    for (const it of source2.items)
      mergeValue(ctx, map2, it);
  else if (Array.isArray(source2))
    for (const it of source2)
      mergeValue(ctx, map2, it);
  else
    mergeValue(ctx, map2, source2);
}
function mergeValue(ctx, map2, value) {
  const source2 = resolveAliasValue(ctx, value);
  if (!isMap(source2))
    throw new Error("Merge sources must be maps or map aliases");
  const srcMap = source2.toJSON(null, ctx, Map);
  for (const [key, value2] of srcMap) {
    if (map2 instanceof Map) {
      if (!map2.has(key))
        map2.set(key, value2);
    } else if (map2 instanceof Set) {
      map2.add(key);
    } else if (!Object.prototype.hasOwnProperty.call(map2, key)) {
      Object.defineProperty(map2, key, {
        value: value2,
        writable: true,
        enumerable: true,
        configurable: true
      });
    }
  }
  return map2;
}
function resolveAliasValue(ctx, value) {
  return ctx && isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
}

// node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function addPairToJSMap(ctx, map2, { key, value }) {
  if (isNode(key) && key.addToJSMap)
    key.addToJSMap(ctx, map2, value);
  else if (isMergeKey(ctx, key))
    addMergeToJSMap(ctx, map2, value);
  else {
    const jsKey = toJS(key, "", ctx);
    if (map2 instanceof Map) {
      map2.set(jsKey, toJS(value, jsKey, ctx));
    } else if (map2 instanceof Set) {
      map2.add(jsKey);
    } else {
      const stringKey = stringifyKey(key, jsKey, ctx);
      const jsValue = toJS(value, stringKey, ctx);
      if (stringKey in map2)
        Object.defineProperty(map2, stringKey, {
          value: jsValue,
          writable: true,
          enumerable: true,
          configurable: true
        });
      else
        map2[stringKey] = jsValue;
    }
  }
  return map2;
}
function stringifyKey(key, jsKey, ctx) {
  if (jsKey === null)
    return "";
  if (typeof jsKey !== "object")
    return String(jsKey);
  if (isNode(key) && ctx?.doc) {
    const strCtx = createStringifyContext(ctx.doc, {});
    strCtx.anchors = /* @__PURE__ */ new Set();
    for (const node of ctx.anchors.keys())
      strCtx.anchors.add(node.anchor);
    strCtx.inFlow = true;
    strCtx.inStringifyKey = true;
    const strKey = key.toString(strCtx);
    if (!ctx.mapKeyWarned) {
      let jsonStr = JSON.stringify(strKey);
      if (jsonStr.length > 40)
        jsonStr = jsonStr.substring(0, 36) + '..."';
      warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
      ctx.mapKeyWarned = true;
    }
    return strKey;
  }
  return JSON.stringify(jsKey);
}

// node_modules/yaml/browser/dist/nodes/Pair.js
function createPair(key, value, ctx) {
  const k = createNode(key, void 0, ctx);
  const v = createNode(value, void 0, ctx);
  return new Pair(k, v);
}
var Pair = class _Pair {
  constructor(key, value = null) {
    Object.defineProperty(this, NODE_TYPE, { value: PAIR });
    this.key = key;
    this.value = value;
  }
  clone(schema4) {
    let { key, value } = this;
    if (isNode(key))
      key = key.clone(schema4);
    if (isNode(value))
      value = value.clone(schema4);
    return new _Pair(key, value);
  }
  toJSON(_, ctx) {
    const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
    return addPairToJSMap(ctx, pair, this);
  }
  toString(ctx, onComment, onChompKeep) {
    return ctx?.doc ? stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function stringifyCollection(collection, ctx, options) {
  const flow = ctx.inFlow ?? collection.flow;
  const stringify4 = flow ? stringifyFlowCollection : stringifyBlockCollection;
  return stringify4(collection, ctx, options);
}
function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
  const { indent, options: { commentString } } = ctx;
  const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
  let chompKeep = false;
  const lines = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment2 = null;
    if (isNode(item)) {
      if (!chompKeep && item.spaceBefore)
        lines.push("");
      addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
      if (item.comment)
        comment2 = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (!chompKeep && ik.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
      }
    }
    chompKeep = false;
    let str2 = stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
    if (comment2)
      str2 += lineComment(str2, itemIndent, commentString(comment2));
    if (chompKeep && comment2)
      chompKeep = false;
    lines.push(blockItemPrefix + str2);
  }
  let str;
  if (lines.length === 0) {
    str = flowChars.start + flowChars.end;
  } else {
    str = lines[0];
    for (let i = 1; i < lines.length; ++i) {
      const line = lines[i];
      str += line ? `
${indent}${line}` : "\n";
    }
  }
  if (comment) {
    str += "\n" + indentComment(commentString(comment), indent);
    if (onComment)
      onComment();
  } else if (chompKeep && onChompKeep)
    onChompKeep();
  return str;
}
function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
  const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
  itemIndent += indentStep;
  const itemCtx = Object.assign({}, ctx, {
    indent: itemIndent,
    inFlow: true,
    type: null
  });
  let reqNewline = false;
  let linesAtValue = 0;
  const lines = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment = null;
    if (isNode(item)) {
      if (item.spaceBefore)
        lines.push("");
      addCommentBefore(ctx, lines, item.commentBefore, false);
      if (item.comment)
        comment = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (ik.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, ik.commentBefore, false);
        if (ik.comment)
          reqNewline = true;
      }
      const iv = isNode(item.value) ? item.value : null;
      if (iv) {
        if (iv.comment)
          comment = iv.comment;
        if (iv.commentBefore)
          reqNewline = true;
      } else if (item.value == null && ik?.comment) {
        comment = ik.comment;
      }
    }
    if (comment)
      reqNewline = true;
    let str = stringify(item, itemCtx, () => comment = null);
    reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
    if (i < items.length - 1) {
      str += ",";
    } else if (ctx.options.trailingComma) {
      if (ctx.options.lineWidth > 0) {
        reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
      }
      if (reqNewline) {
        str += ",";
      }
    }
    if (comment)
      str += lineComment(str, itemIndent, commentString(comment));
    lines.push(str);
    linesAtValue = lines.length;
  }
  const { start: start2, end: end2 } = flowChars;
  if (lines.length === 0) {
    return start2 + end2;
  } else {
    if (!reqNewline) {
      const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
      reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
    }
    if (reqNewline) {
      let str = start2;
      for (const line of lines)
        str += line ? `
${indentStep}${indent}${line}` : "\n";
      return `${str}
${indent}${end2}`;
    } else {
      return `${start2}${fcPadding}${lines.join(" ")}${fcPadding}${end2}`;
    }
  }
}
function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
  if (comment && chompKeep)
    comment = comment.replace(/^\n+/, "");
  if (comment) {
    const ic = indentComment(commentString(comment), indent);
    lines.push(ic.trimStart());
  }
}

// node_modules/yaml/browser/dist/nodes/YAMLMap.js
function findPair(items, key) {
  const k = isScalar(key) ? key.value : key;
  for (const it of items) {
    if (isPair(it)) {
      if (it.key === key || it.key === k)
        return it;
      if (isScalar(it.key) && it.key.value === k)
        return it;
    }
  }
  return void 0;
}
var YAMLMap = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:map";
  }
  constructor(schema4) {
    super(MAP, schema4);
    this.items = [];
  }
  /**
   * A generic collection parsing method that can be extended
   * to other node classes that inherit from YAMLMap
   */
  static from(schema4, obj, ctx) {
    const { keepUndefined, replacer } = ctx;
    const map2 = new this(schema4);
    const add = (key, value) => {
      if (typeof replacer === "function")
        value = replacer.call(obj, key, value);
      else if (Array.isArray(replacer) && !replacer.includes(key))
        return;
      if (value !== void 0 || keepUndefined)
        map2.items.push(createPair(key, value, ctx));
    };
    if (obj instanceof Map) {
      for (const [key, value] of obj)
        add(key, value);
    } else if (obj && typeof obj === "object") {
      for (const key of Object.keys(obj))
        add(key, obj[key]);
    }
    if (typeof schema4.sortMapEntries === "function") {
      map2.items.sort(schema4.sortMapEntries);
    }
    return map2;
  }
  /**
   * Adds a value to the collection.
   *
   * @param overwrite - If not set `true`, using a key that is already in the
   *   collection will throw. Otherwise, overwrites the previous value.
   */
  add(pair, overwrite) {
    let _pair;
    if (isPair(pair))
      _pair = pair;
    else if (!pair || typeof pair !== "object" || !("key" in pair)) {
      _pair = new Pair(pair, pair?.value);
    } else
      _pair = new Pair(pair.key, pair.value);
    const prev = findPair(this.items, _pair.key);
    const sortEntries = this.schema?.sortMapEntries;
    if (prev) {
      if (!overwrite)
        throw new Error(`Key ${_pair.key} already set`);
      if (isScalar(prev.value) && isScalarValue(_pair.value))
        prev.value.value = _pair.value;
      else
        prev.value = _pair.value;
    } else if (sortEntries) {
      const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
      if (i === -1)
        this.items.push(_pair);
      else
        this.items.splice(i, 0, _pair);
    } else {
      this.items.push(_pair);
    }
  }
  delete(key) {
    const it = findPair(this.items, key);
    if (!it)
      return false;
    const del = this.items.splice(this.items.indexOf(it), 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const it = findPair(this.items, key);
    const node = it?.value;
    return (!keepScalar && isScalar(node) ? node.value : node) ?? void 0;
  }
  has(key) {
    return !!findPair(this.items, key);
  }
  set(key, value) {
    this.add(new Pair(key, value), true);
  }
  /**
   * @param ctx - Conversion context, originally set in Document#toJS()
   * @param {Class} Type - If set, forces the returned collection type
   * @returns Instance of Type, Map, or Object
   */
  toJSON(_, ctx, Type) {
    const map2 = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
    if (ctx?.onCreate)
      ctx.onCreate(map2);
    for (const item of this.items)
      addPairToJSMap(ctx, map2, item);
    return map2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    for (const item of this.items) {
      if (!isPair(item))
        throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
    }
    if (!ctx.allNullValues && this.hasAllNullValues(false))
      ctx = Object.assign({}, ctx, { allNullValues: true });
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "",
      flowChars: { start: "{", end: "}" },
      itemIndent: ctx.indent || "",
      onChompKeep,
      onComment
    });
  }
};

// node_modules/yaml/browser/dist/schema/common/map.js
var map = {
  collection: "map",
  default: true,
  nodeClass: YAMLMap,
  tag: "tag:yaml.org,2002:map",
  resolve(map2, onError) {
    if (!isMap(map2))
      onError("Expected a mapping for this tag");
    return map2;
  },
  createNode: (schema4, obj, ctx) => YAMLMap.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/nodes/YAMLSeq.js
var YAMLSeq = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:seq";
  }
  constructor(schema4) {
    super(SEQ, schema4);
    this.items = [];
  }
  add(value) {
    this.items.push(value);
  }
  /**
   * Removes a value from the collection.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   *
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return false;
    const del = this.items.splice(idx, 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return void 0;
    const it = this.items[idx];
    return !keepScalar && isScalar(it) ? it.value : it;
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   */
  has(key) {
    const idx = asItemIndex(key);
    return typeof idx === "number" && idx < this.items.length;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   *
   * If `key` does not contain a representation of an integer, this will throw.
   * It may be wrapped in a `Scalar`.
   */
  set(key, value) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      throw new Error(`Expected a valid index, not ${key}.`);
    const prev = this.items[idx];
    if (isScalar(prev) && isScalarValue(value))
      prev.value = value;
    else
      this.items[idx] = value;
  }
  toJSON(_, ctx) {
    const seq2 = [];
    if (ctx?.onCreate)
      ctx.onCreate(seq2);
    let i = 0;
    for (const item of this.items)
      seq2.push(toJS(item, String(i++), ctx));
    return seq2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "- ",
      flowChars: { start: "[", end: "]" },
      itemIndent: (ctx.indent || "") + "  ",
      onChompKeep,
      onComment
    });
  }
  static from(schema4, obj, ctx) {
    const { replacer } = ctx;
    const seq2 = new this(schema4);
    if (obj && Symbol.iterator in Object(obj)) {
      let i = 0;
      for (let it of obj) {
        if (typeof replacer === "function") {
          const key = obj instanceof Set ? it : String(i++);
          it = replacer.call(obj, key, it);
        }
        seq2.items.push(createNode(it, void 0, ctx));
      }
    }
    return seq2;
  }
};
function asItemIndex(key) {
  let idx = isScalar(key) ? key.value : key;
  if (idx && typeof idx === "string")
    idx = Number(idx);
  return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
}

// node_modules/yaml/browser/dist/schema/common/seq.js
var seq = {
  collection: "seq",
  default: true,
  nodeClass: YAMLSeq,
  tag: "tag:yaml.org,2002:seq",
  resolve(seq2, onError) {
    if (!isSeq(seq2))
      onError("Expected a sequence for this tag");
    return seq2;
  },
  createNode: (schema4, obj, ctx) => YAMLSeq.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/schema/common/string.js
var string = {
  identify: (value) => typeof value === "string",
  default: true,
  tag: "tag:yaml.org,2002:str",
  resolve: (str) => str,
  stringify(item, ctx, onComment, onChompKeep) {
    ctx = Object.assign({ actualString: true }, ctx);
    return stringifyString(item, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/common/null.js
var nullTag = {
  identify: (value) => value == null,
  createNode: () => new Scalar(null),
  default: true,
  tag: "tag:yaml.org,2002:null",
  test: /^(?:~|[Nn]ull|NULL)?$/,
  resolve: () => new Scalar(null),
  stringify: ({ source: source2 }, ctx) => typeof source2 === "string" && nullTag.test.test(source2) ? source2 : ctx.options.nullStr
};

// node_modules/yaml/browser/dist/schema/core/bool.js
var boolTag = {
  identify: (value) => typeof value === "boolean",
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
  resolve: (str) => new Scalar(str[0] === "t" || str[0] === "T"),
  stringify({ source: source2, value }, ctx) {
    if (source2 && boolTag.test.test(source2)) {
      const sv = source2[0] === "t" || source2[0] === "T";
      if (value === sv)
        return source2;
    }
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function stringifyNumber({ format, minFractionDigits, tag, value }) {
  if (typeof value === "bigint")
    return String(value);
  const num = typeof value === "number" ? value : Number(value);
  if (!isFinite(num))
    return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
  let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
  if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
    let i = n.indexOf(".");
    if (i < 0) {
      i = n.length;
      n += ".";
    }
    let d = minFractionDigits - (n.length - i - 1);
    while (d-- > 0)
      n += "0";
  }
  return n;
}

// node_modules/yaml/browser/dist/schema/core/float.js
var floatNaN = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
  resolve: (str) => parseFloat(str),
  stringify(node) {
    const num = Number(node.value);
    return isFinite(num) ? num.toExponential() : stringifyNumber(node);
  }
};
var float = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
  resolve(str) {
    const node = new Scalar(parseFloat(str));
    const dot = str.indexOf(".");
    if (dot !== -1 && str[str.length - 1] === "0")
      node.minFractionDigits = str.length - dot - 1;
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/core/int.js
var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
function intStringify(node, radix, prefix) {
  const { value } = node;
  if (intIdentify(value) && value >= 0)
    return prefix + value.toString(radix);
  return stringifyNumber(node);
}
var intOct = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^0o[0-7]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
  stringify: (node) => intStringify(node, 8, "0o")
};
var int = {
  identify: intIdentify,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^0x[0-9a-fA-F]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
  stringify: (node) => intStringify(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/core/schema.js
var schema = [
  map,
  seq,
  string,
  nullTag,
  boolTag,
  intOct,
  int,
  intHex,
  floatNaN,
  floatExp,
  float
];

// node_modules/yaml/browser/dist/schema/json/schema.js
function intIdentify2(value) {
  return typeof value === "bigint" || Number.isInteger(value);
}
var stringifyJSON = ({ value }) => JSON.stringify(value);
var jsonScalars = [
  {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str) => str,
    stringify: stringifyJSON
  },
  {
    identify: (value) => value == null,
    createNode: () => new Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^null$/,
    resolve: () => null,
    stringify: stringifyJSON
  },
  {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^true$|^false$/,
    resolve: (str) => str === "true",
    stringify: stringifyJSON
  },
  {
    identify: intIdentify2,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^-?(?:0|[1-9][0-9]*)$/,
    resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
    stringify: ({ value }) => intIdentify2(value) ? value.toString() : JSON.stringify(value)
  },
  {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
    resolve: (str) => parseFloat(str),
    stringify: stringifyJSON
  }
];
var jsonError = {
  default: true,
  tag: "",
  test: /^/,
  resolve(str, onError) {
    onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
    return str;
  }
};
var schema2 = [map, seq].concat(jsonScalars, jsonError);

// node_modules/yaml/browser/dist/schema/yaml-1.1/binary.js
var binary = {
  identify: (value) => value instanceof Uint8Array,
  // Buffer inherits from Uint8Array
  default: false,
  tag: "tag:yaml.org,2002:binary",
  /**
   * Returns a Buffer in node and an Uint8Array in browsers
   *
   * To use the resulting buffer as an image, you'll want to do something like:
   *
   *   const blob = new Blob([buffer], { type: 'image/jpeg' })
   *   document.querySelector('#photo').src = URL.createObjectURL(blob)
   */
  resolve(src, onError) {
    if (typeof atob === "function") {
      const str = atob(src.replace(/[\n\r]/g, ""));
      const buffer = new Uint8Array(str.length);
      for (let i = 0; i < str.length; ++i)
        buffer[i] = str.charCodeAt(i);
      return buffer;
    } else {
      onError("This environment does not support reading binary tags; either Buffer or atob is required");
      return src;
    }
  },
  stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
    if (!value)
      return "";
    const buf = value;
    let str;
    if (typeof btoa === "function") {
      let s = "";
      for (let i = 0; i < buf.length; ++i)
        s += String.fromCharCode(buf[i]);
      str = btoa(s);
    } else {
      throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
    }
    type ?? (type = Scalar.BLOCK_LITERAL);
    if (type !== Scalar.QUOTE_DOUBLE) {
      const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
      const n = Math.ceil(str.length / lineWidth);
      const lines = new Array(n);
      for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
        lines[i] = str.substr(o, lineWidth);
      }
      str = lines.join(type === Scalar.BLOCK_LITERAL ? "\n" : " ");
    }
    return stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function resolvePairs(seq2, onError) {
  if (isSeq(seq2)) {
    for (let i = 0; i < seq2.items.length; ++i) {
      let item = seq2.items[i];
      if (isPair(item))
        continue;
      else if (isMap(item)) {
        if (item.items.length > 1)
          onError("Each pair must have its own sequence indicator");
        const pair = item.items[0] || new Pair(new Scalar(null));
        if (item.commentBefore)
          pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
        if (item.comment) {
          const cn = pair.value ?? pair.key;
          cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
        }
        item = pair;
      }
      seq2.items[i] = isPair(item) ? item : new Pair(item);
    }
  } else
    onError("Expected a sequence for this tag");
  return seq2;
}
function createPairs(schema4, iterable, ctx) {
  const { replacer } = ctx;
  const pairs2 = new YAMLSeq(schema4);
  pairs2.tag = "tag:yaml.org,2002:pairs";
  let i = 0;
  if (iterable && Symbol.iterator in Object(iterable))
    for (let it of iterable) {
      if (typeof replacer === "function")
        it = replacer.call(iterable, String(i++), it);
      let key, value;
      if (Array.isArray(it)) {
        if (it.length === 2) {
          key = it[0];
          value = it[1];
        } else
          throw new TypeError(`Expected [key, value] tuple: ${it}`);
      } else if (it && it instanceof Object) {
        const keys = Object.keys(it);
        if (keys.length === 1) {
          key = keys[0];
          value = it[key];
        } else {
          throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
        }
      } else {
        key = it;
      }
      pairs2.items.push(createPair(key, value, ctx));
    }
  return pairs2;
}
var pairs = {
  collection: "seq",
  default: false,
  tag: "tag:yaml.org,2002:pairs",
  resolve: resolvePairs,
  createNode: createPairs
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/omap.js
var YAMLOMap = class _YAMLOMap extends YAMLSeq {
  constructor() {
    super();
    this.add = YAMLMap.prototype.add.bind(this);
    this.delete = YAMLMap.prototype.delete.bind(this);
    this.get = YAMLMap.prototype.get.bind(this);
    this.has = YAMLMap.prototype.has.bind(this);
    this.set = YAMLMap.prototype.set.bind(this);
    this.tag = _YAMLOMap.tag;
  }
  /**
   * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
   * but TypeScript won't allow widening the signature of a child method.
   */
  toJSON(_, ctx) {
    if (!ctx)
      return super.toJSON(_);
    const map2 = /* @__PURE__ */ new Map();
    if (ctx?.onCreate)
      ctx.onCreate(map2);
    for (const pair of this.items) {
      let key, value;
      if (isPair(pair)) {
        key = toJS(pair.key, "", ctx);
        value = toJS(pair.value, key, ctx);
      } else {
        key = toJS(pair, "", ctx);
      }
      if (map2.has(key))
        throw new Error("Ordered maps must not include duplicate keys");
      map2.set(key, value);
    }
    return map2;
  }
  static from(schema4, iterable, ctx) {
    const pairs2 = createPairs(schema4, iterable, ctx);
    const omap2 = new this();
    omap2.items = pairs2.items;
    return omap2;
  }
};
YAMLOMap.tag = "tag:yaml.org,2002:omap";
var omap = {
  collection: "seq",
  identify: (value) => value instanceof Map,
  nodeClass: YAMLOMap,
  default: false,
  tag: "tag:yaml.org,2002:omap",
  resolve(seq2, onError) {
    const pairs2 = resolvePairs(seq2, onError);
    const seenKeys = [];
    for (const { key } of pairs2.items) {
      if (isScalar(key)) {
        if (seenKeys.includes(key.value)) {
          onError(`Ordered maps must not include duplicate keys: ${key.value}`);
        } else {
          seenKeys.push(key.value);
        }
      }
    }
    return Object.assign(new YAMLOMap(), pairs2);
  },
  createNode: (schema4, iterable, ctx) => YAMLOMap.from(schema4, iterable, ctx)
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function boolStringify({ value, source: source2 }, ctx) {
  const boolObj = value ? trueTag : falseTag;
  if (source2 && boolObj.test.test(source2))
    return source2;
  return value ? ctx.options.trueStr : ctx.options.falseStr;
}
var trueTag = {
  identify: (value) => value === true,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
  resolve: () => new Scalar(true),
  stringify: boolStringify
};
var falseTag = {
  identify: (value) => value === false,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
  resolve: () => new Scalar(false),
  stringify: boolStringify
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/float.js
var floatNaN2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
  resolve: (str) => parseFloat(str.replace(/_/g, "")),
  stringify(node) {
    const num = Number(node.value);
    return isFinite(num) ? num.toExponential() : stringifyNumber(node);
  }
};
var float2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
  resolve(str) {
    const node = new Scalar(parseFloat(str.replace(/_/g, "")));
    const dot = str.indexOf(".");
    if (dot !== -1) {
      const f = str.substring(dot + 1).replace(/_/g, "");
      if (f[f.length - 1] === "0")
        node.minFractionDigits = f.length;
    }
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/int.js
var intIdentify3 = (value) => typeof value === "bigint" || Number.isInteger(value);
function intResolve2(str, offset, radix, { intAsBigInt }) {
  const sign = str[0];
  if (sign === "-" || sign === "+")
    offset += 1;
  str = str.substring(offset).replace(/_/g, "");
  if (intAsBigInt) {
    switch (radix) {
      case 2:
        str = `0b${str}`;
        break;
      case 8:
        str = `0o${str}`;
        break;
      case 16:
        str = `0x${str}`;
        break;
    }
    const n2 = BigInt(str);
    return sign === "-" ? BigInt(-1) * n2 : n2;
  }
  const n = parseInt(str, radix);
  return sign === "-" ? -1 * n : n;
}
function intStringify2(node, radix, prefix) {
  const { value } = node;
  if (intIdentify3(value)) {
    const str = value.toString(radix);
    return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
  }
  return stringifyNumber(node);
}
var intBin = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "BIN",
  test: /^[-+]?0b[0-1_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 2, 2, opt),
  stringify: (node) => intStringify2(node, 2, "0b")
};
var intOct2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^[-+]?0[0-7_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 1, 8, opt),
  stringify: (node) => intStringify2(node, 8, "0")
};
var int2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9][0-9_]*$/,
  resolve: (str, _onError, opt) => intResolve2(str, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^[-+]?0x[0-9a-fA-F_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 2, 16, opt),
  stringify: (node) => intStringify2(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/set.js
var YAMLSet = class _YAMLSet extends YAMLMap {
  constructor(schema4) {
    super(schema4);
    this.tag = _YAMLSet.tag;
  }
  add(key) {
    let pair;
    if (isPair(key))
      pair = key;
    else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
      pair = new Pair(key.key, null);
    else
      pair = new Pair(key, null);
    const prev = findPair(this.items, pair.key);
    if (!prev)
      this.items.push(pair);
  }
  /**
   * If `keepPair` is `true`, returns the Pair matching `key`.
   * Otherwise, returns the value of that Pair's key.
   */
  get(key, keepPair) {
    const pair = findPair(this.items, key);
    return !keepPair && isPair(pair) ? isScalar(pair.key) ? pair.key.value : pair.key : pair;
  }
  set(key, value) {
    if (typeof value !== "boolean")
      throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
    const prev = findPair(this.items, key);
    if (prev && !value) {
      this.items.splice(this.items.indexOf(prev), 1);
    } else if (!prev && value) {
      this.items.push(new Pair(key));
    }
  }
  toJSON(_, ctx) {
    return super.toJSON(_, ctx, Set);
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    if (this.hasAllNullValues(true))
      return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
    else
      throw new Error("Set items must all have null values");
  }
  static from(schema4, iterable, ctx) {
    const { replacer } = ctx;
    const set2 = new this(schema4);
    if (iterable && Symbol.iterator in Object(iterable))
      for (let value of iterable) {
        if (typeof replacer === "function")
          value = replacer.call(iterable, value, value);
        set2.items.push(createPair(value, null, ctx));
      }
    return set2;
  }
};
YAMLSet.tag = "tag:yaml.org,2002:set";
var set = {
  collection: "map",
  identify: (value) => value instanceof Set,
  nodeClass: YAMLSet,
  default: false,
  tag: "tag:yaml.org,2002:set",
  createNode: (schema4, iterable, ctx) => YAMLSet.from(schema4, iterable, ctx),
  resolve(map2, onError) {
    if (isMap(map2)) {
      if (map2.hasAllNullValues(true))
        return Object.assign(new YAMLSet(), map2);
      else
        onError("Set items must all have null values");
    } else
      onError("Expected a mapping for this tag");
    return map2;
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function parseSexagesimal(str, asBigInt) {
  const sign = str[0];
  const parts2 = sign === "-" || sign === "+" ? str.substring(1) : str;
  const num = (n) => asBigInt ? BigInt(n) : Number(n);
  const res = parts2.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
  return sign === "-" ? num(-1) * res : res;
}
function stringifySexagesimal(node) {
  let { value } = node;
  let num = (n) => n;
  if (typeof value === "bigint")
    num = (n) => BigInt(n);
  else if (isNaN(value) || !isFinite(value))
    return stringifyNumber(node);
  let sign = "";
  if (value < 0) {
    sign = "-";
    value *= num(-1);
  }
  const _60 = num(60);
  const parts2 = [value % _60];
  if (value < 60) {
    parts2.unshift(0);
  } else {
    value = (value - parts2[0]) / _60;
    parts2.unshift(value % _60);
    if (value >= 60) {
      value = (value - parts2[0]) / _60;
      parts2.unshift(value);
    }
  }
  return sign + parts2.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var intTime = {
  identify: (value) => typeof value === "bigint" || Number.isInteger(value),
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
  resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
  stringify: stringifySexagesimal
};
var floatTime = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
  resolve: (str) => parseSexagesimal(str, false),
  stringify: stringifySexagesimal
};
var timestamp = {
  identify: (value) => value instanceof Date,
  default: true,
  tag: "tag:yaml.org,2002:timestamp",
  // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
  // may be omitted altogether, resulting in a date format. In such a case, the time part is
  // assumed to be 00:00:00Z (start of day, UTC).
  test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
  resolve(str) {
    const match = str.match(timestamp.test);
    if (!match)
      throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
    const [, year, month, day, hour, minute, second] = match.map(Number);
    const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
    let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
    const tz = match[8];
    if (tz && tz !== "Z") {
      let d = parseSexagesimal(tz, false);
      if (Math.abs(d) < 30)
        d *= 60;
      date -= 6e4 * d;
    }
    return new Date(date);
  },
  stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/schema.js
var schema3 = [
  map,
  seq,
  string,
  nullTag,
  trueTag,
  falseTag,
  intBin,
  intOct2,
  int2,
  intHex2,
  floatNaN2,
  floatExp2,
  float2,
  binary,
  merge,
  omap,
  pairs,
  set,
  intTime,
  floatTime,
  timestamp
];

// node_modules/yaml/browser/dist/schema/tags.js
var schemas = /* @__PURE__ */ new Map([
  ["core", schema],
  ["failsafe", [map, seq, string]],
  ["json", schema2],
  ["yaml11", schema3],
  ["yaml-1.1", schema3]
]);
var tagsByName = {
  binary,
  bool: boolTag,
  float,
  floatExp,
  floatNaN,
  floatTime,
  int,
  intHex,
  intOct,
  intTime,
  map,
  merge,
  null: nullTag,
  omap,
  pairs,
  seq,
  set,
  timestamp
};
var coreKnownTags = {
  "tag:yaml.org,2002:binary": binary,
  "tag:yaml.org,2002:merge": merge,
  "tag:yaml.org,2002:omap": omap,
  "tag:yaml.org,2002:pairs": pairs,
  "tag:yaml.org,2002:set": set,
  "tag:yaml.org,2002:timestamp": timestamp
};
function getTags(customTags, schemaName, addMergeTag) {
  const schemaTags = schemas.get(schemaName);
  if (schemaTags && !customTags) {
    return addMergeTag && !schemaTags.includes(merge) ? schemaTags.concat(merge) : schemaTags.slice();
  }
  let tags = schemaTags;
  if (!tags) {
    if (Array.isArray(customTags))
      tags = [];
    else {
      const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
    }
  }
  if (Array.isArray(customTags)) {
    for (const tag of customTags)
      tags = tags.concat(tag);
  } else if (typeof customTags === "function") {
    tags = customTags(tags.slice());
  }
  if (addMergeTag)
    tags = tags.concat(merge);
  return tags.reduce((tags2, tag) => {
    const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
    if (!tagObj) {
      const tagName = JSON.stringify(tag);
      const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
    }
    if (!tags2.includes(tagObj))
      tags2.push(tagObj);
    return tags2;
  }, []);
}

// node_modules/yaml/browser/dist/schema/Schema.js
var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
var Schema = class _Schema {
  constructor({ compat, customTags, merge: merge2, resolveKnownTags, schema: schema4, sortMapEntries, toStringDefaults }) {
    this.compat = Array.isArray(compat) ? getTags(compat, "compat") : compat ? getTags(null, compat) : null;
    this.name = typeof schema4 === "string" && schema4 || "core";
    this.knownTags = resolveKnownTags ? coreKnownTags : {};
    this.tags = getTags(customTags, this.name, merge2);
    this.toStringOptions = toStringDefaults ?? null;
    Object.defineProperty(this, MAP, { value: map });
    Object.defineProperty(this, SCALAR, { value: string });
    Object.defineProperty(this, SEQ, { value: seq });
    this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
  }
  clone() {
    const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
    copy.tags = this.tags.slice();
    return copy;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function stringifyDocument(doc, options) {
  const lines = [];
  let hasDirectives = options.directives === true;
  if (options.directives !== false && doc.directives) {
    const dir = doc.directives.toString(doc);
    if (dir) {
      lines.push(dir);
      hasDirectives = true;
    } else if (doc.directives.docStart)
      hasDirectives = true;
  }
  if (hasDirectives)
    lines.push("---");
  const ctx = createStringifyContext(doc, options);
  const { commentString } = ctx.options;
  if (doc.commentBefore) {
    if (lines.length !== 1)
      lines.unshift("");
    const cs = commentString(doc.commentBefore);
    lines.unshift(indentComment(cs, ""));
  }
  let chompKeep = false;
  let contentComment = null;
  if (doc.contents) {
    if (isNode(doc.contents)) {
      if (doc.contents.spaceBefore && hasDirectives)
        lines.push("");
      if (doc.contents.commentBefore) {
        const cs = commentString(doc.contents.commentBefore);
        lines.push(indentComment(cs, ""));
      }
      ctx.forceBlockIndent = !!doc.comment;
      contentComment = doc.contents.comment;
    }
    const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
    let body = stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
    if (contentComment)
      body += lineComment(body, "", commentString(contentComment));
    if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
      lines[lines.length - 1] = `--- ${body}`;
    } else
      lines.push(body);
  } else {
    lines.push(stringify(doc.contents, ctx));
  }
  if (doc.directives?.docEnd) {
    if (doc.comment) {
      const cs = commentString(doc.comment);
      if (cs.includes("\n")) {
        lines.push("...");
        lines.push(indentComment(cs, ""));
      } else {
        lines.push(`... ${cs}`);
      }
    } else {
      lines.push("...");
    }
  } else {
    let dc = doc.comment;
    if (dc && chompKeep)
      dc = dc.replace(/^\n+/, "");
    if (dc) {
      if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
        lines.push("");
      lines.push(indentComment(commentString(dc), ""));
    }
  }
  return lines.join("\n") + "\n";
}

// node_modules/yaml/browser/dist/doc/Document.js
var Document = class _Document {
  constructor(value, replacer, options) {
    this.commentBefore = null;
    this.comment = null;
    this.errors = [];
    this.warnings = [];
    Object.defineProperty(this, NODE_TYPE, { value: DOC });
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const opt = Object.assign({
      intAsBigInt: false,
      keepSourceTokens: false,
      logLevel: "warn",
      prettyErrors: true,
      strict: true,
      stringKeys: false,
      uniqueKeys: true,
      version: "1.2"
    }, options);
    this.options = opt;
    let { version } = opt;
    if (options?._directives) {
      this.directives = options._directives.atDocument();
      if (this.directives.yaml.explicit)
        version = this.directives.yaml.version;
    } else
      this.directives = new Directives({ version });
    this.setSchema(version, options);
    this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
  }
  /**
   * Create a deep copy of this Document and its contents.
   *
   * Custom Node values that inherit from `Object` still refer to their original instances.
   */
  clone() {
    const copy = Object.create(_Document.prototype, {
      [NODE_TYPE]: { value: DOC }
    });
    copy.commentBefore = this.commentBefore;
    copy.comment = this.comment;
    copy.errors = this.errors.slice();
    copy.warnings = this.warnings.slice();
    copy.options = Object.assign({}, this.options);
    if (this.directives)
      copy.directives = this.directives.clone();
    copy.schema = this.schema.clone();
    copy.contents = isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** Adds a value to the document. */
  add(value) {
    if (assertCollection(this.contents))
      this.contents.add(value);
  }
  /** Adds a value to the document. */
  addIn(path, value) {
    if (assertCollection(this.contents))
      this.contents.addIn(path, value);
  }
  /**
   * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
   *
   * If `node` already has an anchor, `name` is ignored.
   * Otherwise, the `node.anchor` value will be set to `name`,
   * or if an anchor with that name is already present in the document,
   * `name` will be used as a prefix for a new unique anchor.
   * If `name` is undefined, the generated anchor will use 'a' as a prefix.
   */
  createAlias(node, name) {
    if (!node.anchor) {
      const prev = anchorNames(this);
      node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      !name || prev.has(name) ? findNewAnchor(name || "a", prev) : name;
    }
    return new Alias(node.anchor);
  }
  createNode(value, replacer, options) {
    let _replacer = void 0;
    if (typeof replacer === "function") {
      value = replacer.call({ "": value }, "", value);
      _replacer = replacer;
    } else if (Array.isArray(replacer)) {
      const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
      const asStr = replacer.filter(keyToStr).map(String);
      if (asStr.length > 0)
        replacer = replacer.concat(asStr);
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
    const { onAnchor, setAnchors, sourceObjects } = createNodeAnchors(
      this,
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      anchorPrefix || "a"
    );
    const ctx = {
      aliasDuplicateObjects: aliasDuplicateObjects ?? true,
      keepUndefined: keepUndefined ?? false,
      onAnchor,
      onTagObj,
      replacer: _replacer,
      schema: this.schema,
      sourceObjects
    };
    const node = createNode(value, tag, ctx);
    if (flow && isCollection(node))
      node.flow = true;
    setAnchors();
    return node;
  }
  /**
   * Convert a key and a value into a `Pair` using the current schema,
   * recursively wrapping all values as `Scalar` or `Collection` nodes.
   */
  createPair(key, value, options = {}) {
    const k = this.createNode(key, null, options);
    const v = this.createNode(value, null, options);
    return new Pair(k, v);
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    return assertCollection(this.contents) ? this.contents.delete(key) : false;
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path) {
    if (isEmptyPath(path)) {
      if (this.contents == null)
        return false;
      this.contents = null;
      return true;
    }
    return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  get(key, keepScalar) {
    return isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
  }
  /**
   * Returns item at `path`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path, keepScalar) {
    if (isEmptyPath(path))
      return !keepScalar && isScalar(this.contents) ? this.contents.value : this.contents;
    return isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
  }
  /**
   * Checks if the document includes a value with the key `key`.
   */
  has(key) {
    return isCollection(this.contents) ? this.contents.has(key) : false;
  }
  /**
   * Checks if the document includes a value at `path`.
   */
  hasIn(path) {
    if (isEmptyPath(path))
      return this.contents !== void 0;
    return isCollection(this.contents) ? this.contents.hasIn(path) : false;
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  set(key, value) {
    if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, [key], value);
    } else if (assertCollection(this.contents)) {
      this.contents.set(key, value);
    }
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path, value) {
    if (isEmptyPath(path)) {
      this.contents = value;
    } else if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, Array.from(path), value);
    } else if (assertCollection(this.contents)) {
      this.contents.setIn(path, value);
    }
  }
  /**
   * Change the YAML version and schema used by the document.
   * A `null` version disables support for directives, explicit tags, anchors, and aliases.
   * It also requires the `schema` option to be given as a `Schema` instance value.
   *
   * Overrides all previously set schema options.
   */
  setSchema(version, options = {}) {
    if (typeof version === "number")
      version = String(version);
    let opt;
    switch (version) {
      case "1.1":
        if (this.directives)
          this.directives.yaml.version = "1.1";
        else
          this.directives = new Directives({ version: "1.1" });
        opt = { resolveKnownTags: false, schema: "yaml-1.1" };
        break;
      case "1.2":
      case "next":
        if (this.directives)
          this.directives.yaml.version = version;
        else
          this.directives = new Directives({ version });
        opt = { resolveKnownTags: true, schema: "core" };
        break;
      case null:
        if (this.directives)
          delete this.directives;
        opt = null;
        break;
      default: {
        const sv = JSON.stringify(version);
        throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
      }
    }
    if (options.schema instanceof Object)
      this.schema = options.schema;
    else if (opt)
      this.schema = new Schema(Object.assign(opt, options));
    else
      throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
  }
  // json & jsonArg are only used from toJSON()
  toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc: this,
      keep: !json,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this.contents, jsonArg ?? "", ctx);
    if (typeof onAnchor === "function")
      for (const { count, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
  /**
   * A JSON representation of the document `contents`.
   *
   * @param jsonArg Used by `JSON.stringify` to indicate the array index or
   *   property name.
   */
  toJSON(jsonArg, onAnchor) {
    return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
  }
  /** A YAML representation of the document. */
  toString(options = {}) {
    if (this.errors.length > 0)
      throw new Error("Document with errors cannot be stringified");
    if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
      const s = JSON.stringify(options.indent);
      throw new Error(`"indent" option must be a positive integer, not ${s}`);
    }
    return stringifyDocument(this, options);
  }
};
function assertCollection(contents) {
  if (isCollection(contents))
    return true;
  throw new Error("Expected a YAML collection as document contents");
}

// node_modules/yaml/browser/dist/errors.js
var YAMLError = class extends Error {
  constructor(name, pos, code, message) {
    super();
    this.name = name;
    this.code = code;
    this.message = message;
    this.pos = pos;
  }
};
var YAMLParseError = class extends YAMLError {
  constructor(pos, code, message) {
    super("YAMLParseError", pos, code, message);
  }
};
var YAMLWarning = class extends YAMLError {
  constructor(pos, code, message) {
    super("YAMLWarning", pos, code, message);
  }
};
var prettifyError = (src, lc) => (error) => {
  if (error.pos[0] === -1)
    return;
  error.linePos = error.pos.map((pos) => lc.linePos(pos));
  const { line, col } = error.linePos[0];
  error.message += ` at line ${line}, column ${col}`;
  let ci = col - 1;
  let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
  if (ci >= 60 && lineStr.length > 80) {
    const trimStart = Math.min(ci - 39, lineStr.length - 79);
    lineStr = "\u2026" + lineStr.substring(trimStart);
    ci -= trimStart - 1;
  }
  if (lineStr.length > 80)
    lineStr = lineStr.substring(0, 79) + "\u2026";
  if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
    let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
    if (prev.length > 80)
      prev = prev.substring(0, 79) + "\u2026\n";
    lineStr = prev + lineStr;
  }
  if (/[^ ]/.test(lineStr)) {
    let count = 1;
    const end2 = error.linePos[1];
    if (end2?.line === line && end2.col > col) {
      count = Math.max(1, Math.min(end2.col - col, 80 - ci));
    }
    const pointer = " ".repeat(ci) + "^".repeat(count);
    error.message += `:

${lineStr}
${pointer}
`;
  }
};

// node_modules/yaml/browser/dist/compose/resolve-props.js
function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
  let spaceBefore = false;
  let atNewline = startOnNewline;
  let hasSpace = startOnNewline;
  let comment = "";
  let commentSep = "";
  let hasNewline = false;
  let reqSpace = false;
  let tab = null;
  let anchor = null;
  let tag = null;
  let newlineAfterProp = null;
  let comma = null;
  let found = null;
  let start2 = null;
  for (const token of tokens) {
    if (reqSpace) {
      if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
        onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      reqSpace = false;
    }
    if (tab) {
      if (atNewline && token.type !== "comment" && token.type !== "newline") {
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      }
      tab = null;
    }
    switch (token.type) {
      case "space":
        if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
          tab = token;
        }
        hasSpace = true;
        break;
      case "comment": {
        if (!hasSpace)
          onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
        const cb = token.source.substring(1) || " ";
        if (!comment)
          comment = cb;
        else
          comment += commentSep + cb;
        commentSep = "";
        atNewline = false;
        break;
      }
      case "newline":
        if (atNewline) {
          if (comment)
            comment += token.source;
          else if (!found || indicator !== "seq-item-ind")
            spaceBefore = true;
        } else
          commentSep += token.source;
        atNewline = true;
        hasNewline = true;
        if (anchor || tag)
          newlineAfterProp = token;
        hasSpace = true;
        break;
      case "anchor":
        if (anchor)
          onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
        if (token.source.endsWith(":"))
          onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
        anchor = token;
        start2 ?? (start2 = token.offset);
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      case "tag": {
        if (tag)
          onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
        tag = token;
        start2 ?? (start2 = token.offset);
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      }
      case indicator:
        if (anchor || tag)
          onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
        if (found)
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
        found = token;
        atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
        hasSpace = false;
        break;
      case "comma":
        if (flow) {
          if (comma)
            onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
          comma = token;
          atNewline = false;
          hasSpace = false;
          break;
        }
      // else fallthrough
      default:
        onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
        atNewline = false;
        hasSpace = false;
    }
  }
  const last = tokens[tokens.length - 1];
  const end2 = last ? last.offset + last.source.length : offset;
  if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
    onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
  }
  if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
    onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
  return {
    comma,
    found,
    spaceBefore,
    comment,
    hasNewline,
    anchor,
    tag,
    newlineAfterProp,
    end: end2,
    start: start2 ?? end2
  };
}

// node_modules/yaml/browser/dist/compose/util-contains-newline.js
function containsNewline(key) {
  if (!key)
    return null;
  switch (key.type) {
    case "alias":
    case "scalar":
    case "double-quoted-scalar":
    case "single-quoted-scalar":
      if (key.source.includes("\n"))
        return true;
      if (key.end) {
        for (const st of key.end)
          if (st.type === "newline")
            return true;
      }
      return false;
    case "flow-collection":
      for (const it of key.items) {
        for (const st of it.start)
          if (st.type === "newline")
            return true;
        if (it.sep) {
          for (const st of it.sep)
            if (st.type === "newline")
              return true;
        }
        if (containsNewline(it.key) || containsNewline(it.value))
          return true;
      }
      return false;
    default:
      return true;
  }
}

// node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function flowIndentCheck(indent, fc, onError) {
  if (fc?.type === "flow-collection") {
    const end2 = fc.end[0];
    if (end2.indent === indent && (end2.source === "]" || end2.source === "}") && containsNewline(fc)) {
      const msg = "Flow end indicator should be more indented than parent";
      onError(end2, "BAD_INDENT", msg, true);
    }
  }
}

// node_modules/yaml/browser/dist/compose/util-map-includes.js
function mapIncludes(ctx, items, search) {
  const { uniqueKeys } = ctx.options;
  if (uniqueKeys === false)
    return false;
  const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || isScalar(a) && isScalar(b) && a.value === b.value;
  return items.some((pair) => isEqual(pair.key, search));
}

// node_modules/yaml/browser/dist/compose/resolve-block-map.js
var startColMsg = "All mapping items must start at the same column";
function resolveBlockMap({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bm, onError, tag) {
  const NodeClass = tag?.nodeClass ?? YAMLMap;
  const map2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  let offset = bm.offset;
  let commentEnd = null;
  for (const collItem of bm.items) {
    const { start: start2, key, sep, value } = collItem;
    const keyProps = resolveProps(start2, {
      indicator: "explicit-key-ind",
      next: key ?? sep?.[0],
      offset,
      onError,
      parentIndent: bm.indent,
      startOnNewline: true
    });
    const implicitKey = !keyProps.found;
    if (implicitKey) {
      if (key) {
        if (key.type === "block-seq")
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
        else if ("indent" in key && key.indent !== bm.indent)
          onError(offset, "BAD_INDENT", startColMsg);
      }
      if (!keyProps.anchor && !keyProps.tag && !sep) {
        commentEnd = keyProps.end;
        if (keyProps.comment) {
          if (map2.comment)
            map2.comment += "\n" + keyProps.comment;
          else
            map2.comment = keyProps.comment;
        }
        continue;
      }
      if (keyProps.newlineAfterProp || containsNewline(key)) {
        onError(key ?? start2[start2.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
      }
    } else if (keyProps.found?.indent !== bm.indent) {
      onError(offset, "BAD_INDENT", startColMsg);
    }
    ctx.atKey = true;
    const keyStart = keyProps.end;
    const keyNode = key ? composeNode2(ctx, key, keyProps, onError) : composeEmptyNode2(ctx, keyStart, start2, null, keyProps, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bm.indent, key, onError);
    ctx.atKey = false;
    if (mapIncludes(ctx, map2.items, keyNode))
      onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
    const valueProps = resolveProps(sep ?? [], {
      indicator: "map-value-ind",
      next: value,
      offset: keyNode.range[2],
      onError,
      parentIndent: bm.indent,
      startOnNewline: !key || key.type === "block-scalar"
    });
    offset = valueProps.end;
    if (valueProps.found) {
      if (implicitKey) {
        if (value?.type === "block-map" && !valueProps.hasNewline)
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
        if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
          onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : composeEmptyNode2(ctx, offset, sep, null, valueProps, onError);
      if (ctx.schema.compat)
        flowIndentCheck(bm.indent, value, onError);
      offset = valueNode.range[2];
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    } else {
      if (implicitKey)
        onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
      if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    }
  }
  if (commentEnd && commentEnd < offset)
    onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
  map2.range = [bm.offset, offset, commentEnd ?? offset];
  return map2;
}

// node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function resolveBlockSeq({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bs, onError, tag) {
  const NodeClass = tag?.nodeClass ?? YAMLSeq;
  const seq2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = bs.offset;
  let commentEnd = null;
  for (const { start: start2, value } of bs.items) {
    const props = resolveProps(start2, {
      indicator: "seq-item-ind",
      next: value,
      offset,
      onError,
      parentIndent: bs.indent,
      startOnNewline: true
    });
    if (!props.found) {
      if (props.anchor || props.tag || value) {
        if (value?.type === "block-seq")
          onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
        else
          onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
      } else {
        commentEnd = props.end;
        if (props.comment)
          seq2.comment = props.comment;
        continue;
      }
    }
    const node = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, start2, null, props, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bs.indent, value, onError);
    offset = node.range[2];
    seq2.items.push(node);
  }
  seq2.range = [bs.offset, offset, commentEnd ?? offset];
  return seq2;
}

// node_modules/yaml/browser/dist/compose/resolve-end.js
function resolveEnd(end2, offset, reqSpace, onError) {
  let comment = "";
  if (end2) {
    let hasSpace = false;
    let sep = "";
    for (const token of end2) {
      const { source: source2, type } = token;
      switch (type) {
        case "space":
          hasSpace = true;
          break;
        case "comment": {
          if (reqSpace && !hasSpace)
            onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
          const cb = source2.substring(1) || " ";
          if (!comment)
            comment = cb;
          else
            comment += sep + cb;
          sep = "";
          break;
        }
        case "newline":
          if (comment)
            sep += source2;
          hasSpace = true;
          break;
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
      }
      offset += source2.length;
    }
  }
  return { comment, offset };
}

// node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
var blockMsg = "Block collections are not allowed within flow collections";
var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
function resolveFlowCollection({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, fc, onError, tag) {
  const isMap2 = fc.start.source === "{";
  const fcName = isMap2 ? "flow map" : "flow sequence";
  const NodeClass = tag?.nodeClass ?? (isMap2 ? YAMLMap : YAMLSeq);
  const coll = new NodeClass(ctx.schema);
  coll.flow = true;
  const atRoot = ctx.atRoot;
  if (atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = fc.offset + fc.start.source.length;
  for (let i = 0; i < fc.items.length; ++i) {
    const collItem = fc.items[i];
    const { start: start2, key, sep, value } = collItem;
    const props = resolveProps(start2, {
      flow: fcName,
      indicator: "explicit-key-ind",
      next: key ?? sep?.[0],
      offset,
      onError,
      parentIndent: fc.indent,
      startOnNewline: false
    });
    if (!props.found) {
      if (!props.anchor && !props.tag && !sep && !value) {
        if (i === 0 && props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        else if (i < fc.items.length - 1)
          onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
        if (props.comment) {
          if (coll.comment)
            coll.comment += "\n" + props.comment;
          else
            coll.comment = props.comment;
        }
        offset = props.end;
        continue;
      }
      if (!isMap2 && ctx.options.strict && containsNewline(key))
        onError(
          key,
          // checked by containsNewline()
          "MULTILINE_IMPLICIT_KEY",
          "Implicit keys of flow sequence pairs need to be on a single line"
        );
    }
    if (i === 0) {
      if (props.comma)
        onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
    } else {
      if (!props.comma)
        onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
      if (props.comment) {
        let prevItemComment = "";
        loop: for (const st of start2) {
          switch (st.type) {
            case "comma":
            case "space":
              break;
            case "comment":
              prevItemComment = st.source.substring(1);
              break loop;
            default:
              break loop;
          }
        }
        if (prevItemComment) {
          let prev = coll.items[coll.items.length - 1];
          if (isPair(prev))
            prev = prev.value ?? prev.key;
          if (prev.comment)
            prev.comment += "\n" + prevItemComment;
          else
            prev.comment = prevItemComment;
          props.comment = props.comment.substring(prevItemComment.length + 1);
        }
      }
    }
    if (!isMap2 && !sep && !props.found) {
      const valueNode = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, sep, null, props, onError);
      coll.items.push(valueNode);
      offset = valueNode.range[2];
      if (isBlock(value))
        onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
    } else {
      ctx.atKey = true;
      const keyStart = props.end;
      const keyNode = key ? composeNode2(ctx, key, props, onError) : composeEmptyNode2(ctx, keyStart, start2, null, props, onError);
      if (isBlock(key))
        onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
      ctx.atKey = false;
      const valueProps = resolveProps(sep ?? [], {
        flow: fcName,
        indicator: "map-value-ind",
        next: value,
        offset: keyNode.range[2],
        onError,
        parentIndent: fc.indent,
        startOnNewline: false
      });
      if (valueProps.found) {
        if (!isMap2 && !props.found && ctx.options.strict) {
          if (sep)
            for (const st of sep) {
              if (st === valueProps.found)
                break;
              if (st.type === "newline") {
                onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                break;
              }
            }
          if (props.start < valueProps.found.offset - 1024)
            onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
        }
      } else if (value) {
        if ("source" in value && value.source?.[0] === ":")
          onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
        else
          onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode2(ctx, valueProps.end, sep, null, valueProps, onError) : null;
      if (valueNode) {
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      if (isMap2) {
        const map2 = coll;
        if (mapIncludes(ctx, map2.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        map2.items.push(pair);
      } else {
        const map2 = new YAMLMap(ctx.schema);
        map2.flow = true;
        map2.items.push(pair);
        const endRange = (valueNode ?? keyNode).range;
        map2.range = [keyNode.range[0], endRange[1], endRange[2]];
        coll.items.push(map2);
      }
      offset = valueNode ? valueNode.range[2] : valueProps.end;
    }
  }
  const expectedEnd = isMap2 ? "}" : "]";
  const [ce, ...ee] = fc.end;
  let cePos = offset;
  if (ce?.source === expectedEnd)
    cePos = ce.offset + ce.source.length;
  else {
    const name = fcName[0].toUpperCase() + fcName.substring(1);
    const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
    onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
    if (ce && ce.source.length !== 1)
      ee.unshift(ce);
  }
  if (ee.length > 0) {
    const end2 = resolveEnd(ee, cePos, ctx.options.strict, onError);
    if (end2.comment) {
      if (coll.comment)
        coll.comment += "\n" + end2.comment;
      else
        coll.comment = end2.comment;
    }
    coll.range = [fc.offset, cePos, end2.offset];
  } else {
    coll.range = [fc.offset, cePos, cePos];
  }
  return coll;
}

// node_modules/yaml/browser/dist/compose/compose-collection.js
function resolveCollection(CN2, ctx, token, onError, tagName, tag) {
  const coll = token.type === "block-map" ? resolveBlockMap(CN2, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq(CN2, ctx, token, onError, tag) : resolveFlowCollection(CN2, ctx, token, onError, tag);
  const Coll = coll.constructor;
  if (tagName === "!" || tagName === Coll.tagName) {
    coll.tag = Coll.tagName;
    return coll;
  }
  if (tagName)
    coll.tag = tagName;
  return coll;
}
function composeCollection(CN2, ctx, token, props, onError) {
  const tagToken = props.tag;
  const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
  if (token.type === "block-seq") {
    const { anchor, newlineAfterProp: nl } = props;
    const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
    if (lastProp && (!nl || nl.offset < lastProp.offset)) {
      const message = "Missing newline after block sequence props";
      onError(lastProp, "MISSING_CHAR", message);
    }
  }
  const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
  if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.tagName && expType === "seq") {
    return resolveCollection(CN2, ctx, token, onError, tagName);
  }
  let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
  if (!tag) {
    const kt = ctx.schema.knownTags[tagName];
    if (kt?.collection === expType) {
      ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
      tag = kt;
    } else {
      if (kt) {
        onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
      } else {
        onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
      }
      return resolveCollection(CN2, ctx, token, onError, tagName);
    }
  }
  const coll = resolveCollection(CN2, ctx, token, onError, tagName, tag);
  const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
  const node = isNode(res) ? res : new Scalar(res);
  node.range = coll.range;
  node.tag = tagName;
  if (tag?.format)
    node.format = tag.format;
  return node;
}

// node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function resolveBlockScalar(ctx, scalar, onError) {
  const start2 = scalar.offset;
  const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
  if (!header)
    return { value: "", type: null, comment: "", range: [start2, start2, start2] };
  const type = header.mode === ">" ? Scalar.BLOCK_FOLDED : Scalar.BLOCK_LITERAL;
  const lines = scalar.source ? splitLines(scalar.source) : [];
  let chompStart = lines.length;
  for (let i = lines.length - 1; i >= 0; --i) {
    const content = lines[i][1];
    if (content === "" || content === "\r")
      chompStart = i;
    else
      break;
  }
  if (chompStart === 0) {
    const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
    let end3 = start2 + header.length;
    if (scalar.source)
      end3 += scalar.source.length;
    return { value: value2, type, comment: header.comment, range: [start2, end3, end3] };
  }
  let trimIndent = scalar.indent + header.indent;
  let offset = scalar.offset + header.length;
  let contentStart = 0;
  for (let i = 0; i < chompStart; ++i) {
    const [indent, content] = lines[i];
    if (content === "" || content === "\r") {
      if (header.indent === 0 && indent.length > trimIndent)
        trimIndent = indent.length;
    } else {
      if (indent.length < trimIndent) {
        const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
        onError(offset + indent.length, "MISSING_CHAR", message);
      }
      if (header.indent === 0)
        trimIndent = indent.length;
      contentStart = i;
      if (trimIndent === 0 && !ctx.atRoot) {
        const message = "Block scalar values in collections must be indented";
        onError(offset, "BAD_INDENT", message);
      }
      break;
    }
    offset += indent.length + content.length + 1;
  }
  for (let i = lines.length - 1; i >= chompStart; --i) {
    if (lines[i][0].length > trimIndent)
      chompStart = i + 1;
  }
  let value = "";
  let sep = "";
  let prevMoreIndented = false;
  for (let i = 0; i < contentStart; ++i)
    value += lines[i][0].slice(trimIndent) + "\n";
  for (let i = contentStart; i < chompStart; ++i) {
    let [indent, content] = lines[i];
    offset += indent.length + content.length + 1;
    const crlf = content[content.length - 1] === "\r";
    if (crlf)
      content = content.slice(0, -1);
    if (content && indent.length < trimIndent) {
      const src = header.indent ? "explicit indentation indicator" : "first line";
      const message = `Block scalar lines must not be less indented than their ${src}`;
      onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
      indent = "";
    }
    if (type === Scalar.BLOCK_LITERAL) {
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
    } else if (indent.length > trimIndent || content[0] === "	") {
      if (sep === " ")
        sep = "\n";
      else if (!prevMoreIndented && sep === "\n")
        sep = "\n\n";
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
      prevMoreIndented = true;
    } else if (content === "") {
      if (sep === "\n")
        value += "\n";
      else
        sep = "\n";
    } else {
      value += sep + content;
      sep = " ";
      prevMoreIndented = false;
    }
  }
  switch (header.chomp) {
    case "-":
      break;
    case "+":
      for (let i = chompStart; i < lines.length; ++i)
        value += "\n" + lines[i][0].slice(trimIndent);
      if (value[value.length - 1] !== "\n")
        value += "\n";
      break;
    default:
      value += "\n";
  }
  const end2 = start2 + header.length + scalar.source.length;
  return { value, type, comment: header.comment, range: [start2, end2, end2] };
}
function parseBlockScalarHeader({ offset, props }, strict, onError) {
  if (props[0].type !== "block-scalar-header") {
    onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
    return null;
  }
  const { source: source2 } = props[0];
  const mode = source2[0];
  let indent = 0;
  let chomp = "";
  let error = -1;
  for (let i = 1; i < source2.length; ++i) {
    const ch = source2[i];
    if (!chomp && (ch === "-" || ch === "+"))
      chomp = ch;
    else {
      const n = Number(ch);
      if (!indent && n)
        indent = n;
      else if (error === -1)
        error = offset + i;
    }
  }
  if (error !== -1)
    onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source2}`);
  let hasSpace = false;
  let comment = "";
  let length = source2.length;
  for (let i = 1; i < props.length; ++i) {
    const token = props[i];
    switch (token.type) {
      case "space":
        hasSpace = true;
      // fallthrough
      case "newline":
        length += token.source.length;
        break;
      case "comment":
        if (strict && !hasSpace) {
          const message = "Comments must be separated from other tokens by white space characters";
          onError(token, "MISSING_CHAR", message);
        }
        length += token.source.length;
        comment = token.source.substring(1);
        break;
      case "error":
        onError(token, "UNEXPECTED_TOKEN", token.message);
        length += token.source.length;
        break;
      /* istanbul ignore next should not happen */
      default: {
        const message = `Unexpected token in block scalar header: ${token.type}`;
        onError(token, "UNEXPECTED_TOKEN", message);
        const ts = token.source;
        if (ts && typeof ts === "string")
          length += ts.length;
      }
    }
  }
  return { mode, indent, chomp, comment, length };
}
function splitLines(source2) {
  const split = source2.split(/\n( *)/);
  const first = split[0];
  const m = first.match(/^( *)/);
  const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
  const lines = [line0];
  for (let i = 1; i < split.length; i += 2)
    lines.push([split[i], split[i + 1]]);
  return lines;
}

// node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function resolveFlowScalar(scalar, strict, onError) {
  const { offset, type, source: source2, end: end2 } = scalar;
  let _type;
  let value;
  const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
  switch (type) {
    case "scalar":
      _type = Scalar.PLAIN;
      value = plainValue(source2, _onError);
      break;
    case "single-quoted-scalar":
      _type = Scalar.QUOTE_SINGLE;
      value = singleQuotedValue(source2, _onError);
      break;
    case "double-quoted-scalar":
      _type = Scalar.QUOTE_DOUBLE;
      value = doubleQuotedValue(source2, _onError);
      break;
    /* istanbul ignore next should not happen */
    default:
      onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
      return {
        value: "",
        type: null,
        comment: "",
        range: [offset, offset + source2.length, offset + source2.length]
      };
  }
  const valueEnd = offset + source2.length;
  const re = resolveEnd(end2, valueEnd, strict, onError);
  return {
    value,
    type: _type,
    comment: re.comment,
    range: [offset, valueEnd, re.offset]
  };
}
function plainValue(source2, onError) {
  let badChar = "";
  switch (source2[0]) {
    /* istanbul ignore next should not happen */
    case "	":
      badChar = "a tab character";
      break;
    case ",":
      badChar = "flow indicator character ,";
      break;
    case "%":
      badChar = "directive indicator character %";
      break;
    case "|":
    case ">": {
      badChar = `block scalar indicator ${source2[0]}`;
      break;
    }
    case "@":
    case "`": {
      badChar = `reserved character ${source2[0]}`;
      break;
    }
  }
  if (badChar)
    onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
  return unfoldLines(source2);
}
function singleQuotedValue(source2, onError) {
  if (source2[source2.length - 1] !== "'" || source2.length === 1)
    onError(source2.length, "MISSING_CHAR", "Missing closing 'quote");
  return unfoldLines(source2.slice(1, -1)).replace(/''/g, "'");
}
function unfoldLines(source2) {
  const line = /(.*?)\r?\n/sy;
  let match = line.exec(source2);
  if (!match)
    return source2;
  let trimEnd, trimBoth;
  try {
    trimEnd = new RegExp("(?<![ 	])[ 	]+$");
    trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
  } catch {
    trimEnd = /[ \t]+$/;
    trimBoth = /^[ \t]+|[ \t]+$/g;
  }
  let res = match[1].replace(trimEnd, "");
  let sep = " ";
  let pos = line.lastIndex;
  while (match = line.exec(source2)) {
    const lm = match[1].replace(trimBoth, "");
    if (lm === "") {
      if (sep === "\n")
        res += sep;
      else
        sep = "\n";
    } else {
      res += sep + lm;
      sep = " ";
    }
    pos = line.lastIndex;
  }
  const last = /[ \t]*(.*)/sy;
  last.lastIndex = pos;
  match = last.exec(source2);
  return res + sep + (match?.[1] ?? "");
}
function doubleQuotedValue(source2, onError) {
  let res = "";
  for (let i = 1; i < source2.length - 1; ++i) {
    const ch = source2[i];
    if (ch === "\r" && source2[i + 1] === "\n")
      continue;
    if (ch === "\n") {
      const { fold, offset } = foldNewline(source2, i);
      res += fold;
      i = offset;
    } else if (ch === "\\") {
      let next = source2[++i];
      const cc = escapeCodes[next];
      if (cc)
        res += cc;
      else if (next === "\n") {
        next = source2[i + 1];
        while (next === " " || next === "	")
          next = source2[++i + 1];
      } else if (next === "\r" && source2[i + 1] === "\n") {
        next = source2[++i + 1];
        while (next === " " || next === "	")
          next = source2[++i + 1];
      } else if (next === "x" || next === "u" || next === "U") {
        const length = next === "x" ? 2 : next === "u" ? 4 : 8;
        res += parseCharCode(source2, i + 1, length, onError);
        i += length;
      } else {
        const raw = source2.substr(i - 1, 2);
        onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        res += raw;
      }
    } else if (ch === " " || ch === "	") {
      const wsStart = i;
      let next = source2[i + 1];
      while (next === " " || next === "	")
        next = source2[++i + 1];
      if (next !== "\n" && !(next === "\r" && source2[i + 2] === "\n"))
        res += i > wsStart ? source2.slice(wsStart, i + 1) : ch;
    } else {
      res += ch;
    }
  }
  if (source2[source2.length - 1] !== '"' || source2.length === 1)
    onError(source2.length, "MISSING_CHAR", 'Missing closing "quote');
  return res;
}
function foldNewline(source2, offset) {
  let fold = "";
  let ch = source2[offset + 1];
  while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
    if (ch === "\r" && source2[offset + 2] !== "\n")
      break;
    if (ch === "\n")
      fold += "\n";
    offset += 1;
    ch = source2[offset + 1];
  }
  if (!fold)
    fold = " ";
  return { fold, offset };
}
var escapeCodes = {
  "0": "\0",
  // null character
  a: "\x07",
  // bell character
  b: "\b",
  // backspace
  e: "\x1B",
  // escape character
  f: "\f",
  // form feed
  n: "\n",
  // line feed
  r: "\r",
  // carriage return
  t: "	",
  // horizontal tab
  v: "\v",
  // vertical tab
  N: "\x85",
  // Unicode next line
  _: "\xA0",
  // Unicode non-breaking space
  L: "\u2028",
  // Unicode line separator
  P: "\u2029",
  // Unicode paragraph separator
  " ": " ",
  '"': '"',
  "/": "/",
  "\\": "\\",
  "	": "	"
};
function parseCharCode(source2, offset, length, onError) {
  const cc = source2.substr(offset, length);
  const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
  const code = ok ? parseInt(cc, 16) : NaN;
  try {
    return String.fromCodePoint(code);
  } catch {
    const raw = source2.substr(offset - 2, length + 2);
    onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
    return raw;
  }
}

// node_modules/yaml/browser/dist/compose/compose-scalar.js
function composeScalar(ctx, token, tagToken, onError) {
  const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar(ctx, token, onError) : resolveFlowScalar(token, ctx.options.strict, onError);
  const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
  let tag;
  if (ctx.options.stringKeys && ctx.atKey) {
    tag = ctx.schema[SCALAR];
  } else if (tagName)
    tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
  else if (token.type === "scalar")
    tag = findScalarTagByTest(ctx, value, token, onError);
  else
    tag = ctx.schema[SCALAR];
  let scalar;
  try {
    const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
    scalar = isScalar(res) ? res : new Scalar(res);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
    scalar = new Scalar(value);
  }
  scalar.range = range;
  scalar.source = value;
  if (type)
    scalar.type = type;
  if (tagName)
    scalar.tag = tagName;
  if (tag.format)
    scalar.format = tag.format;
  if (comment)
    scalar.comment = comment;
  return scalar;
}
function findScalarTagByName(schema4, value, tagName, tagToken, onError) {
  if (tagName === "!")
    return schema4[SCALAR];
  const matchWithTest = [];
  for (const tag of schema4.tags) {
    if (!tag.collection && tag.tag === tagName) {
      if (tag.default && tag.test)
        matchWithTest.push(tag);
      else
        return tag;
    }
  }
  for (const tag of matchWithTest)
    if (tag.test?.test(value))
      return tag;
  const kt = schema4.knownTags[tagName];
  if (kt && !kt.collection) {
    schema4.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
    return kt;
  }
  onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
  return schema4[SCALAR];
}
function findScalarTagByTest({ atKey, directives, schema: schema4 }, value, token, onError) {
  const tag = schema4.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema4[SCALAR];
  if (schema4.compat) {
    const compat = schema4.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema4[SCALAR];
    if (tag.tag !== compat.tag) {
      const ts = directives.tagString(tag.tag);
      const cs = directives.tagString(compat.tag);
      const msg = `Value may be parsed as either ${ts} or ${cs}`;
      onError(token, "TAG_RESOLVE_FAILED", msg, true);
    }
  }
  return tag;
}

// node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function emptyScalarPosition(offset, before, pos) {
  if (before) {
    pos ?? (pos = before.length);
    for (let i = pos - 1; i >= 0; --i) {
      let st = before[i];
      switch (st.type) {
        case "space":
        case "comment":
        case "newline":
          offset -= st.source.length;
          continue;
      }
      st = before[++i];
      while (st?.type === "space") {
        offset += st.source.length;
        st = before[++i];
      }
      break;
    }
  }
  return offset;
}

// node_modules/yaml/browser/dist/compose/compose-node.js
var CN = { composeNode, composeEmptyNode };
function composeNode(ctx, token, props, onError) {
  const atKey = ctx.atKey;
  const { spaceBefore, comment, anchor, tag } = props;
  let node;
  let isSrcToken = true;
  switch (token.type) {
    case "alias":
      node = composeAlias(ctx, token, onError);
      if (anchor || tag)
        onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
      break;
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "block-scalar":
      node = composeScalar(ctx, token, tag, onError);
      if (anchor)
        node.anchor = anchor.source.substring(1);
      break;
    case "block-map":
    case "block-seq":
    case "flow-collection":
      try {
        node = composeCollection(CN, ctx, token, props, onError);
        if (anchor)
          node.anchor = anchor.source.substring(1);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        onError(token, "RESOURCE_EXHAUSTION", message);
      }
      break;
    default: {
      const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
      onError(token, "UNEXPECTED_TOKEN", message);
      isSrcToken = false;
    }
  }
  node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
  if (anchor && node.anchor === "")
    onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  if (atKey && ctx.options.stringKeys && (!isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
    const msg = "With stringKeys, all keys must be strings";
    onError(tag ?? token, "NON_STRING_KEY", msg);
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    if (token.type === "scalar" && token.source === "")
      node.comment = comment;
    else
      node.commentBefore = comment;
  }
  if (ctx.options.keepSourceTokens && isSrcToken)
    node.srcToken = token;
  return node;
}
function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end: end2 }, onError) {
  const token = {
    type: "scalar",
    offset: emptyScalarPosition(offset, before, pos),
    indent: -1,
    source: ""
  };
  const node = composeScalar(ctx, token, tag, onError);
  if (anchor) {
    node.anchor = anchor.source.substring(1);
    if (node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    node.comment = comment;
    node.range[2] = end2;
  }
  return node;
}
function composeAlias({ options }, { offset, source: source2, end: end2 }, onError) {
  const alias = new Alias(source2.substring(1));
  if (alias.source === "")
    onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
  if (alias.source.endsWith(":"))
    onError(offset + source2.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
  const valueEnd = offset + source2.length;
  const re = resolveEnd(end2, valueEnd, options.strict, onError);
  alias.range = [offset, valueEnd, re.offset];
  if (re.comment)
    alias.comment = re.comment;
  return alias;
}

// node_modules/yaml/browser/dist/compose/compose-doc.js
function composeDoc(options, directives, { offset, start: start2, value, end: end2 }, onError) {
  const opts = Object.assign({ _directives: directives }, options);
  const doc = new Document(void 0, opts);
  const ctx = {
    atKey: false,
    atRoot: true,
    directives: doc.directives,
    options: doc.options,
    schema: doc.schema
  };
  const props = resolveProps(start2, {
    indicator: "doc-start",
    next: value ?? end2?.[0],
    offset,
    onError,
    parentIndent: 0,
    startOnNewline: true
  });
  if (props.found) {
    doc.directives.docStart = true;
    if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
      onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
  }
  doc.contents = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start2, null, props, onError);
  const contentEnd = doc.contents.range[2];
  const re = resolveEnd(end2, contentEnd, false, onError);
  if (re.comment)
    doc.comment = re.comment;
  doc.range = [offset, contentEnd, re.offset];
  return doc;
}

// node_modules/yaml/browser/dist/compose/composer.js
function getErrorPos(src) {
  if (typeof src === "number")
    return [src, src + 1];
  if (Array.isArray(src))
    return src.length === 2 ? src : [src[0], src[1]];
  const { offset, source: source2 } = src;
  return [offset, offset + (typeof source2 === "string" ? source2.length : 1)];
}
function parsePrelude(prelude) {
  let comment = "";
  let atComment = false;
  let afterEmptyLine = false;
  for (let i = 0; i < prelude.length; ++i) {
    const source2 = prelude[i];
    switch (source2[0]) {
      case "#":
        comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source2.substring(1) || " ");
        atComment = true;
        afterEmptyLine = false;
        break;
      case "%":
        if (prelude[i + 1]?.[0] !== "#")
          i += 1;
        atComment = false;
        break;
      default:
        if (!atComment)
          afterEmptyLine = true;
        atComment = false;
    }
  }
  return { comment, afterEmptyLine };
}
var Composer = class {
  constructor(options = {}) {
    this.doc = null;
    this.atDirectives = false;
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
    this.onError = (source2, code, message, warning) => {
      const pos = getErrorPos(source2);
      if (warning)
        this.warnings.push(new YAMLWarning(pos, code, message));
      else
        this.errors.push(new YAMLParseError(pos, code, message));
    };
    this.directives = new Directives({ version: options.version || "1.2" });
    this.options = options;
  }
  decorate(doc, afterDoc) {
    const { comment, afterEmptyLine } = parsePrelude(this.prelude);
    if (comment) {
      const dc = doc.contents;
      if (afterDoc) {
        doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
      } else if (afterEmptyLine || doc.directives.docStart || !dc) {
        doc.commentBefore = comment;
      } else if (isCollection(dc) && !dc.flow && dc.items.length > 0) {
        let it = dc.items[0];
        if (isPair(it))
          it = it.key;
        const cb = it.commentBefore;
        it.commentBefore = cb ? `${comment}
${cb}` : comment;
      } else {
        const cb = dc.commentBefore;
        dc.commentBefore = cb ? `${comment}
${cb}` : comment;
      }
    }
    if (afterDoc) {
      for (let i = 0; i < this.errors.length; ++i)
        doc.errors.push(this.errors[i]);
      for (let i = 0; i < this.warnings.length; ++i)
        doc.warnings.push(this.warnings[i]);
    } else {
      doc.errors = this.errors;
      doc.warnings = this.warnings;
    }
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
  }
  /**
   * Current stream status information.
   *
   * Mostly useful at the end of input for an empty stream.
   */
  streamInfo() {
    return {
      comment: parsePrelude(this.prelude).comment,
      directives: this.directives,
      errors: this.errors,
      warnings: this.warnings
    };
  }
  /**
   * Compose tokens into documents.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *compose(tokens, forceDoc = false, endOffset = -1) {
    for (const token of tokens)
      yield* this.next(token);
    yield* this.end(forceDoc, endOffset);
  }
  /** Advance the composer by one CST token. */
  *next(token) {
    switch (token.type) {
      case "directive":
        this.directives.add(token.source, (offset, message, warning) => {
          const pos = getErrorPos(token);
          pos[0] += offset;
          this.onError(pos, "BAD_DIRECTIVE", message, warning);
        });
        this.prelude.push(token.source);
        this.atDirectives = true;
        break;
      case "document": {
        const doc = composeDoc(this.options, this.directives, token, this.onError);
        if (this.atDirectives && !doc.directives.docStart)
          this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
        this.decorate(doc, false);
        if (this.doc)
          yield this.doc;
        this.doc = doc;
        this.atDirectives = false;
        break;
      }
      case "byte-order-mark":
      case "space":
        break;
      case "comment":
      case "newline":
        this.prelude.push(token.source);
        break;
      case "error": {
        const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
        const error = new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
        if (this.atDirectives || !this.doc)
          this.errors.push(error);
        else
          this.doc.errors.push(error);
        break;
      }
      case "doc-end": {
        if (!this.doc) {
          const msg = "Unexpected doc-end without preceding document";
          this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
          break;
        }
        this.doc.directives.docEnd = true;
        const end2 = resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
        this.decorate(this.doc, true);
        if (end2.comment) {
          const dc = this.doc.comment;
          this.doc.comment = dc ? `${dc}
${end2.comment}` : end2.comment;
        }
        this.doc.range[2] = end2.offset;
        break;
      }
      default:
        this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
    }
  }
  /**
   * Call at end of input to yield any remaining document.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *end(forceDoc = false, endOffset = -1) {
    if (this.doc) {
      this.decorate(this.doc, true);
      yield this.doc;
      this.doc = null;
    } else if (forceDoc) {
      const opts = Object.assign({ _directives: this.directives }, this.options);
      const doc = new Document(void 0, opts);
      if (this.atDirectives)
        this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
      doc.range = [0, endOffset, endOffset];
      this.decorate(doc, false);
      yield doc;
    }
  }
};

// node_modules/yaml/browser/dist/parse/cst-visit.js
var BREAK2 = Symbol("break visit");
var SKIP2 = Symbol("skip children");
var REMOVE2 = Symbol("remove item");
function visit2(cst, visitor) {
  if ("type" in cst && cst.type === "document")
    cst = { start: cst.start, value: cst.value };
  _visit(Object.freeze([]), cst, visitor);
}
visit2.BREAK = BREAK2;
visit2.SKIP = SKIP2;
visit2.REMOVE = REMOVE2;
visit2.itemAtPath = (cst, path) => {
  let item = cst;
  for (const [field, index] of path) {
    const tok = item?.[field];
    if (tok && "items" in tok) {
      item = tok.items[index];
    } else
      return void 0;
  }
  return item;
};
visit2.parentCollection = (cst, path) => {
  const parent = visit2.itemAtPath(cst, path.slice(0, -1));
  const field = path[path.length - 1][0];
  const coll = parent?.[field];
  if (coll && "items" in coll)
    return coll;
  throw new Error("Parent collection not found");
};
function _visit(path, item, visitor) {
  let ctrl = visitor(item, path);
  if (typeof ctrl === "symbol")
    return ctrl;
  for (const field of ["key", "value"]) {
    const token = item[field];
    if (token && "items" in token) {
      for (let i = 0; i < token.items.length; ++i) {
        const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK2)
          return BREAK2;
        else if (ci === REMOVE2) {
          token.items.splice(i, 1);
          i -= 1;
        }
      }
      if (typeof ctrl === "function" && field === "key")
        ctrl = ctrl(item, path);
    }
  }
  return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
}

// node_modules/yaml/browser/dist/parse/cst.js
var BOM = "\uFEFF";
var DOCUMENT = "";
var FLOW_END = "";
var SCALAR2 = "";
function tokenType(source2) {
  switch (source2) {
    case BOM:
      return "byte-order-mark";
    case DOCUMENT:
      return "doc-mode";
    case FLOW_END:
      return "flow-error-end";
    case SCALAR2:
      return "scalar";
    case "---":
      return "doc-start";
    case "...":
      return "doc-end";
    case "":
    case "\n":
    case "\r\n":
      return "newline";
    case "-":
      return "seq-item-ind";
    case "?":
      return "explicit-key-ind";
    case ":":
      return "map-value-ind";
    case "{":
      return "flow-map-start";
    case "}":
      return "flow-map-end";
    case "[":
      return "flow-seq-start";
    case "]":
      return "flow-seq-end";
    case ",":
      return "comma";
  }
  switch (source2[0]) {
    case " ":
    case "	":
      return "space";
    case "#":
      return "comment";
    case "%":
      return "directive-line";
    case "*":
      return "alias";
    case "&":
      return "anchor";
    case "!":
      return "tag";
    case "'":
      return "single-quoted-scalar";
    case '"':
      return "double-quoted-scalar";
    case "|":
    case ">":
      return "block-scalar-header";
  }
  return null;
}

// node_modules/yaml/browser/dist/parse/lexer.js
function isEmpty(ch) {
  switch (ch) {
    case void 0:
    case " ":
    case "\n":
    case "\r":
    case "	":
      return true;
    default:
      return false;
  }
}
var hexDigits = new Set("0123456789ABCDEFabcdef");
var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
var flowIndicatorChars = new Set(",[]{}");
var invalidAnchorChars = new Set(" ,[]{}\n\r	");
var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
var Lexer = class {
  constructor() {
    this.atEnd = false;
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    this.buffer = "";
    this.flowKey = false;
    this.flowLevel = 0;
    this.indentNext = 0;
    this.indentValue = 0;
    this.lineEndPos = null;
    this.next = null;
    this.pos = 0;
  }
  /**
   * Generate YAML tokens from the `source` string. If `incomplete`,
   * a part of the last line may be left as a buffer for the next call.
   *
   * @returns A generator of lexical tokens
   */
  *lex(source2, incomplete = false) {
    if (source2) {
      if (typeof source2 !== "string")
        throw TypeError("source is not a string");
      this.buffer = this.buffer ? this.buffer + source2 : source2;
      this.lineEndPos = null;
    }
    this.atEnd = !incomplete;
    let next = this.next ?? "stream";
    while (next && (incomplete || this.hasChars(1)))
      next = yield* this.parseNext(next);
  }
  atLineEnd() {
    let i = this.pos;
    let ch = this.buffer[i];
    while (ch === " " || ch === "	")
      ch = this.buffer[++i];
    if (!ch || ch === "#" || ch === "\n")
      return true;
    if (ch === "\r")
      return this.buffer[i + 1] === "\n";
    return false;
  }
  charAt(n) {
    return this.buffer[this.pos + n];
  }
  continueScalar(offset) {
    let ch = this.buffer[offset];
    if (this.indentNext > 0) {
      let indent = 0;
      while (ch === " ")
        ch = this.buffer[++indent + offset];
      if (ch === "\r") {
        const next = this.buffer[indent + offset + 1];
        if (next === "\n" || !next && !this.atEnd)
          return offset + indent + 1;
      }
      return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
    }
    if (ch === "-" || ch === ".") {
      const dt = this.buffer.substr(offset, 3);
      if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
        return -1;
    }
    return offset;
  }
  getLine() {
    let end2 = this.lineEndPos;
    if (typeof end2 !== "number" || end2 !== -1 && end2 < this.pos) {
      end2 = this.buffer.indexOf("\n", this.pos);
      this.lineEndPos = end2;
    }
    if (end2 === -1)
      return this.atEnd ? this.buffer.substring(this.pos) : null;
    if (this.buffer[end2 - 1] === "\r")
      end2 -= 1;
    return this.buffer.substring(this.pos, end2);
  }
  hasChars(n) {
    return this.pos + n <= this.buffer.length;
  }
  setNext(state) {
    this.buffer = this.buffer.substring(this.pos);
    this.pos = 0;
    this.lineEndPos = null;
    this.next = state;
    return null;
  }
  peek(n) {
    return this.buffer.substr(this.pos, n);
  }
  *parseNext(next) {
    switch (next) {
      case "stream":
        return yield* this.parseStream();
      case "line-start":
        return yield* this.parseLineStart();
      case "block-start":
        return yield* this.parseBlockStart();
      case "doc":
        return yield* this.parseDocument();
      case "flow":
        return yield* this.parseFlowCollection();
      case "quoted-scalar":
        return yield* this.parseQuotedScalar();
      case "block-scalar":
        return yield* this.parseBlockScalar();
      case "plain-scalar":
        return yield* this.parsePlainScalar();
    }
  }
  *parseStream() {
    let line = this.getLine();
    if (line === null)
      return this.setNext("stream");
    if (line[0] === BOM) {
      yield* this.pushCount(1);
      line = line.substring(1);
    }
    if (line[0] === "%") {
      let dirEnd = line.length;
      let cs = line.indexOf("#");
      while (cs !== -1) {
        const ch = line[cs - 1];
        if (ch === " " || ch === "	") {
          dirEnd = cs - 1;
          break;
        } else {
          cs = line.indexOf("#", cs + 1);
        }
      }
      while (true) {
        const ch = line[dirEnd - 1];
        if (ch === " " || ch === "	")
          dirEnd -= 1;
        else
          break;
      }
      const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
      yield* this.pushCount(line.length - n);
      this.pushNewline();
      return "stream";
    }
    if (this.atLineEnd()) {
      const sp = yield* this.pushSpaces(true);
      yield* this.pushCount(line.length - sp);
      yield* this.pushNewline();
      return "stream";
    }
    yield DOCUMENT;
    return yield* this.parseLineStart();
  }
  *parseLineStart() {
    const ch = this.charAt(0);
    if (!ch && !this.atEnd)
      return this.setNext("line-start");
    if (ch === "-" || ch === ".") {
      if (!this.atEnd && !this.hasChars(4))
        return this.setNext("line-start");
      const s = this.peek(3);
      if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
        yield* this.pushCount(3);
        this.indentValue = 0;
        this.indentNext = 0;
        return s === "---" ? "doc" : "stream";
      }
    }
    this.indentValue = yield* this.pushSpaces(false);
    if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
      this.indentNext = this.indentValue;
    return yield* this.parseBlockStart();
  }
  *parseBlockStart() {
    const [ch0, ch1] = this.peek(2);
    if (!ch1 && !this.atEnd)
      return this.setNext("block-start");
    if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
      const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
      this.indentNext = this.indentValue + 1;
      this.indentValue += n;
      return "block-start";
    }
    return "doc";
  }
  *parseDocument() {
    yield* this.pushSpaces(true);
    const line = this.getLine();
    if (line === null)
      return this.setNext("doc");
    let n = yield* this.pushIndicators();
    switch (line[n]) {
      case "#":
        yield* this.pushCount(line.length - n);
      // fallthrough
      case void 0:
        yield* this.pushNewline();
        return yield* this.parseLineStart();
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel = 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        return "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "doc";
      case '"':
      case "'":
        return yield* this.parseQuotedScalar();
      case "|":
      case ">":
        n += yield* this.parseBlockScalarHeader();
        n += yield* this.pushSpaces(true);
        yield* this.pushCount(line.length - n);
        yield* this.pushNewline();
        return yield* this.parseBlockScalar();
      default:
        return yield* this.parsePlainScalar();
    }
  }
  *parseFlowCollection() {
    let nl, sp;
    let indent = -1;
    do {
      nl = yield* this.pushNewline();
      if (nl > 0) {
        sp = yield* this.pushSpaces(false);
        this.indentValue = indent = sp;
      } else {
        sp = 0;
      }
      sp += yield* this.pushSpaces(true);
    } while (nl + sp > 0);
    const line = this.getLine();
    if (line === null)
      return this.setNext("flow");
    if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
      const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
      if (!atFlowEndMarker) {
        this.flowLevel = 0;
        yield FLOW_END;
        return yield* this.parseLineStart();
      }
    }
    let n = 0;
    while (line[n] === ",") {
      n += yield* this.pushCount(1);
      n += yield* this.pushSpaces(true);
      this.flowKey = false;
    }
    n += yield* this.pushIndicators();
    switch (line[n]) {
      case void 0:
        return "flow";
      case "#":
        yield* this.pushCount(line.length - n);
        return "flow";
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel += 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        this.flowKey = true;
        this.flowLevel -= 1;
        return this.flowLevel ? "flow" : "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "flow";
      case '"':
      case "'":
        this.flowKey = true;
        return yield* this.parseQuotedScalar();
      case ":": {
        const next = this.charAt(1);
        if (this.flowKey || isEmpty(next) || next === ",") {
          this.flowKey = false;
          yield* this.pushCount(1);
          yield* this.pushSpaces(true);
          return "flow";
        }
      }
      // fallthrough
      default:
        this.flowKey = false;
        return yield* this.parsePlainScalar();
    }
  }
  *parseQuotedScalar() {
    const quote = this.charAt(0);
    let end2 = this.buffer.indexOf(quote, this.pos + 1);
    if (quote === "'") {
      while (end2 !== -1 && this.buffer[end2 + 1] === "'")
        end2 = this.buffer.indexOf("'", end2 + 2);
    } else {
      while (end2 !== -1) {
        let n = 0;
        while (this.buffer[end2 - 1 - n] === "\\")
          n += 1;
        if (n % 2 === 0)
          break;
        end2 = this.buffer.indexOf('"', end2 + 1);
      }
    }
    const qb = this.buffer.substring(0, end2);
    let nl = qb.indexOf("\n", this.pos);
    if (nl !== -1) {
      while (nl !== -1) {
        const cs = this.continueScalar(nl + 1);
        if (cs === -1)
          break;
        nl = qb.indexOf("\n", cs);
      }
      if (nl !== -1) {
        end2 = nl - (qb[nl - 1] === "\r" ? 2 : 1);
      }
    }
    if (end2 === -1) {
      if (!this.atEnd)
        return this.setNext("quoted-scalar");
      end2 = this.buffer.length;
    }
    yield* this.pushToIndex(end2 + 1, false);
    return this.flowLevel ? "flow" : "doc";
  }
  *parseBlockScalarHeader() {
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    let i = this.pos;
    while (true) {
      const ch = this.buffer[++i];
      if (ch === "+")
        this.blockScalarKeep = true;
      else if (ch > "0" && ch <= "9")
        this.blockScalarIndent = Number(ch) - 1;
      else if (ch !== "-")
        break;
    }
    return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
  }
  *parseBlockScalar() {
    let nl = this.pos - 1;
    let indent = 0;
    let ch;
    loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
      switch (ch) {
        case " ":
          indent += 1;
          break;
        case "\n":
          nl = i2;
          indent = 0;
          break;
        case "\r": {
          const next = this.buffer[i2 + 1];
          if (!next && !this.atEnd)
            return this.setNext("block-scalar");
          if (next === "\n")
            break;
        }
        // fallthrough
        default:
          break loop;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("block-scalar");
    if (indent >= this.indentNext) {
      if (this.blockScalarIndent === -1)
        this.indentNext = indent;
      else {
        this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
      }
      do {
        const cs = this.continueScalar(nl + 1);
        if (cs === -1)
          break;
        nl = this.buffer.indexOf("\n", cs);
      } while (nl !== -1);
      if (nl === -1) {
        if (!this.atEnd)
          return this.setNext("block-scalar");
        nl = this.buffer.length;
      }
    }
    let i = nl + 1;
    ch = this.buffer[i];
    while (ch === " ")
      ch = this.buffer[++i];
    if (ch === "	") {
      while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
        ch = this.buffer[++i];
      nl = i - 1;
    } else if (!this.blockScalarKeep) {
      do {
        let i2 = nl - 1;
        let ch2 = this.buffer[i2];
        if (ch2 === "\r")
          ch2 = this.buffer[--i2];
        const lastChar = i2;
        while (ch2 === " ")
          ch2 = this.buffer[--i2];
        if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
          nl = i2;
        else
          break;
      } while (true);
    }
    yield SCALAR2;
    yield* this.pushToIndex(nl + 1, true);
    return yield* this.parseLineStart();
  }
  *parsePlainScalar() {
    const inFlow = this.flowLevel > 0;
    let end2 = this.pos - 1;
    let i = this.pos - 1;
    let ch;
    while (ch = this.buffer[++i]) {
      if (ch === ":") {
        const next = this.buffer[i + 1];
        if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
          break;
        end2 = i;
      } else if (isEmpty(ch)) {
        let next = this.buffer[i + 1];
        if (ch === "\r") {
          if (next === "\n") {
            i += 1;
            ch = "\n";
            next = this.buffer[i + 1];
          } else
            end2 = i;
        }
        if (next === "#" || inFlow && flowIndicatorChars.has(next))
          break;
        if (ch === "\n") {
          const cs = this.continueScalar(i + 1);
          if (cs === -1)
            break;
          i = Math.max(i, cs - 2);
        }
      } else {
        if (inFlow && flowIndicatorChars.has(ch))
          break;
        end2 = i;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("plain-scalar");
    yield SCALAR2;
    yield* this.pushToIndex(end2 + 1, true);
    return inFlow ? "flow" : "doc";
  }
  *pushCount(n) {
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos += n;
      return n;
    }
    return 0;
  }
  *pushToIndex(i, allowEmpty) {
    const s = this.buffer.slice(this.pos, i);
    if (s) {
      yield s;
      this.pos += s.length;
      return s.length;
    } else if (allowEmpty)
      yield "";
    return 0;
  }
  *pushIndicators() {
    let n = 0;
    loop: while (true) {
      switch (this.charAt(0)) {
        case "!":
          n += yield* this.pushTag();
          n += yield* this.pushSpaces(true);
          continue loop;
        case "&":
          n += yield* this.pushUntil(isNotAnchorChar);
          n += yield* this.pushSpaces(true);
          continue loop;
        case "-":
        // this is an error
        case "?":
        // this is an error outside flow collections
        case ":": {
          const inFlow = this.flowLevel > 0;
          const ch1 = this.charAt(1);
          if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
            if (!inFlow)
              this.indentNext = this.indentValue + 1;
            else if (this.flowKey)
              this.flowKey = false;
            n += yield* this.pushCount(1);
            n += yield* this.pushSpaces(true);
            continue loop;
          }
        }
      }
      break loop;
    }
    return n;
  }
  *pushTag() {
    if (this.charAt(1) === "<") {
      let i = this.pos + 2;
      let ch = this.buffer[i];
      while (!isEmpty(ch) && ch !== ">")
        ch = this.buffer[++i];
      return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
    } else {
      let i = this.pos + 1;
      let ch = this.buffer[i];
      while (ch) {
        if (tagChars.has(ch))
          ch = this.buffer[++i];
        else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
          ch = this.buffer[i += 3];
        } else
          break;
      }
      return yield* this.pushToIndex(i, false);
    }
  }
  *pushNewline() {
    const ch = this.buffer[this.pos];
    if (ch === "\n")
      return yield* this.pushCount(1);
    else if (ch === "\r" && this.charAt(1) === "\n")
      return yield* this.pushCount(2);
    else
      return 0;
  }
  *pushSpaces(allowTabs) {
    let i = this.pos - 1;
    let ch;
    do {
      ch = this.buffer[++i];
    } while (ch === " " || allowTabs && ch === "	");
    const n = i - this.pos;
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos = i;
    }
    return n;
  }
  *pushUntil(test) {
    let i = this.pos;
    let ch = this.buffer[i];
    while (!test(ch))
      ch = this.buffer[++i];
    return yield* this.pushToIndex(i, false);
  }
};

// node_modules/yaml/browser/dist/parse/line-counter.js
var LineCounter = class {
  constructor() {
    this.lineStarts = [];
    this.addNewLine = (offset) => this.lineStarts.push(offset);
    this.linePos = (offset) => {
      let low = 0;
      let high = this.lineStarts.length;
      while (low < high) {
        const mid = low + high >> 1;
        if (this.lineStarts[mid] < offset)
          low = mid + 1;
        else
          high = mid;
      }
      if (this.lineStarts[low] === offset)
        return { line: low + 1, col: 1 };
      if (low === 0)
        return { line: 0, col: offset };
      const start2 = this.lineStarts[low - 1];
      return { line: low, col: offset - start2 + 1 };
    };
  }
};

// node_modules/yaml/browser/dist/parse/parser.js
function includesToken(list, type) {
  for (let i = 0; i < list.length; ++i)
    if (list[i].type === type)
      return true;
  return false;
}
function findNonEmptyIndex(list) {
  for (let i = 0; i < list.length; ++i) {
    switch (list[i].type) {
      case "space":
      case "comment":
      case "newline":
        break;
      default:
        return i;
    }
  }
  return -1;
}
function isFlowToken(token) {
  switch (token?.type) {
    case "alias":
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "flow-collection":
      return true;
    default:
      return false;
  }
}
function getPrevProps(parent) {
  switch (parent.type) {
    case "document":
      return parent.start;
    case "block-map": {
      const it = parent.items[parent.items.length - 1];
      return it.sep ?? it.start;
    }
    case "block-seq":
      return parent.items[parent.items.length - 1].start;
    /* istanbul ignore next should not happen */
    default:
      return [];
  }
}
function getFirstKeyStartProps(prev) {
  if (prev.length === 0)
    return [];
  let i = prev.length;
  loop: while (--i >= 0) {
    switch (prev[i].type) {
      case "doc-start":
      case "explicit-key-ind":
      case "map-value-ind":
      case "seq-item-ind":
      case "newline":
        break loop;
    }
  }
  while (prev[++i]?.type === "space") {
  }
  return prev.splice(i, prev.length);
}
function arrayPushArray(target, source2) {
  if (source2.length < 1e5)
    Array.prototype.push.apply(target, source2);
  else
    for (let i = 0; i < source2.length; ++i)
      target.push(source2[i]);
}
function fixFlowSeqItems(fc) {
  if (fc.start.type === "flow-seq-start") {
    for (const it of fc.items) {
      if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
        if (it.key)
          it.value = it.key;
        delete it.key;
        if (isFlowToken(it.value)) {
          if (it.value.end)
            arrayPushArray(it.value.end, it.sep);
          else
            it.value.end = it.sep;
        } else
          arrayPushArray(it.start, it.sep);
        delete it.sep;
      }
    }
  }
}
var Parser = class {
  /**
   * @param onNewLine - If defined, called separately with the start position of
   *   each new line (in `parse()`, including the start of input).
   */
  constructor(onNewLine) {
    this.atNewLine = true;
    this.atScalar = false;
    this.indent = 0;
    this.offset = 0;
    this.onKeyLine = false;
    this.stack = [];
    this.source = "";
    this.type = "";
    this.lexer = new Lexer();
    this.onNewLine = onNewLine;
  }
  /**
   * Parse `source` as a YAML stream.
   * If `incomplete`, a part of the last line may be left as a buffer for the next call.
   *
   * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
   *
   * @returns A generator of tokens representing each directive, document, and other structure.
   */
  *parse(source2, incomplete = false) {
    if (this.onNewLine && this.offset === 0)
      this.onNewLine(0);
    for (const lexeme of this.lexer.lex(source2, incomplete))
      yield* this.next(lexeme);
    if (!incomplete)
      yield* this.end();
  }
  /**
   * Advance the parser by the `source` of one lexical token.
   */
  *next(source2) {
    this.source = source2;
    if (this.atScalar) {
      this.atScalar = false;
      yield* this.step();
      this.offset += source2.length;
      return;
    }
    const type = tokenType(source2);
    if (!type) {
      const message = `Not a YAML token: ${source2}`;
      yield* this.pop({ type: "error", offset: this.offset, message, source: source2 });
      this.offset += source2.length;
    } else if (type === "scalar") {
      this.atNewLine = false;
      this.atScalar = true;
      this.type = "scalar";
    } else {
      this.type = type;
      yield* this.step();
      switch (type) {
        case "newline":
          this.atNewLine = true;
          this.indent = 0;
          if (this.onNewLine)
            this.onNewLine(this.offset + source2.length);
          break;
        case "space":
          if (this.atNewLine && source2[0] === " ")
            this.indent += source2.length;
          break;
        case "explicit-key-ind":
        case "map-value-ind":
        case "seq-item-ind":
          if (this.atNewLine)
            this.indent += source2.length;
          break;
        case "doc-mode":
        case "flow-error-end":
          return;
        default:
          this.atNewLine = false;
      }
      this.offset += source2.length;
    }
  }
  /** Call at end of input to push out any remaining constructions */
  *end() {
    while (this.stack.length > 0)
      yield* this.pop();
  }
  get sourceToken() {
    const st = {
      type: this.type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
    return st;
  }
  *step() {
    const top = this.peek(1);
    if (this.type === "doc-end" && top?.type !== "doc-end") {
      while (this.stack.length > 0)
        yield* this.pop();
      this.stack.push({
        type: "doc-end",
        offset: this.offset,
        source: this.source
      });
      return;
    }
    if (!top)
      return yield* this.stream();
    switch (top.type) {
      case "document":
        return yield* this.document(top);
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return yield* this.scalar(top);
      case "block-scalar":
        return yield* this.blockScalar(top);
      case "block-map":
        return yield* this.blockMap(top);
      case "block-seq":
        return yield* this.blockSequence(top);
      case "flow-collection":
        return yield* this.flowCollection(top);
      case "doc-end":
        return yield* this.documentEnd(top);
    }
    yield* this.pop();
  }
  peek(n) {
    return this.stack[this.stack.length - n];
  }
  *pop(error) {
    const token = error ?? this.stack.pop();
    if (!token) {
      const message = "Tried to pop an empty stack";
      yield { type: "error", offset: this.offset, source: "", message };
    } else if (this.stack.length === 0) {
      yield token;
    } else {
      const top = this.peek(1);
      if (token.type === "block-scalar") {
        token.indent = "indent" in top ? top.indent : 0;
      } else if (token.type === "flow-collection" && top.type === "document") {
        token.indent = 0;
      }
      if (token.type === "flow-collection")
        fixFlowSeqItems(token);
      switch (top.type) {
        case "document":
          top.value = token;
          break;
        case "block-scalar":
          top.props.push(token);
          break;
        case "block-map": {
          const it = top.items[top.items.length - 1];
          if (it.value) {
            top.items.push({ start: [], key: token, sep: [] });
            this.onKeyLine = true;
            return;
          } else if (it.sep) {
            it.value = token;
          } else {
            Object.assign(it, { key: token, sep: [] });
            this.onKeyLine = !it.explicitKey;
            return;
          }
          break;
        }
        case "block-seq": {
          const it = top.items[top.items.length - 1];
          if (it.value)
            top.items.push({ start: [], value: token });
          else
            it.value = token;
          break;
        }
        case "flow-collection": {
          const it = top.items[top.items.length - 1];
          if (!it || it.value)
            top.items.push({ start: [], key: token, sep: [] });
          else if (it.sep)
            it.value = token;
          else
            Object.assign(it, { key: token, sep: [] });
          return;
        }
        /* istanbul ignore next should not happen */
        default:
          yield* this.pop();
          yield* this.pop(token);
      }
      if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
        const last = token.items[token.items.length - 1];
        if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
          if (top.type === "document")
            top.end = last.start;
          else
            top.items.push({ start: last.start });
          token.items.splice(-1, 1);
        }
      }
    }
  }
  *stream() {
    switch (this.type) {
      case "directive-line":
        yield { type: "directive", offset: this.offset, source: this.source };
        return;
      case "byte-order-mark":
      case "space":
      case "comment":
      case "newline":
        yield this.sourceToken;
        return;
      case "doc-mode":
      case "doc-start": {
        const doc = {
          type: "document",
          offset: this.offset,
          start: []
        };
        if (this.type === "doc-start")
          doc.start.push(this.sourceToken);
        this.stack.push(doc);
        return;
      }
    }
    yield {
      type: "error",
      offset: this.offset,
      message: `Unexpected ${this.type} token in YAML stream`,
      source: this.source
    };
  }
  *document(doc) {
    if (doc.value)
      return yield* this.lineEnd(doc);
    switch (this.type) {
      case "doc-start": {
        if (findNonEmptyIndex(doc.start) !== -1) {
          yield* this.pop();
          yield* this.step();
        } else
          doc.start.push(this.sourceToken);
        return;
      }
      case "anchor":
      case "tag":
      case "space":
      case "comment":
      case "newline":
        doc.start.push(this.sourceToken);
        return;
    }
    const bv = this.startBlockValue(doc);
    if (bv)
      this.stack.push(bv);
    else {
      yield {
        type: "error",
        offset: this.offset,
        message: `Unexpected ${this.type} token in YAML document`,
        source: this.source
      };
    }
  }
  *scalar(scalar) {
    if (this.type === "map-value-ind") {
      const prev = getPrevProps(this.peek(2));
      const start2 = getFirstKeyStartProps(prev);
      let sep;
      if (scalar.end) {
        sep = scalar.end;
        sep.push(this.sourceToken);
        delete scalar.end;
      } else
        sep = [this.sourceToken];
      const map2 = {
        type: "block-map",
        offset: scalar.offset,
        indent: scalar.indent,
        items: [{ start: start2, key: scalar, sep }]
      };
      this.onKeyLine = true;
      this.stack[this.stack.length - 1] = map2;
    } else
      yield* this.lineEnd(scalar);
  }
  *blockScalar(scalar) {
    switch (this.type) {
      case "space":
      case "comment":
      case "newline":
        scalar.props.push(this.sourceToken);
        return;
      case "scalar":
        scalar.source = this.source;
        this.atNewLine = true;
        this.indent = 0;
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        yield* this.pop();
        break;
      /* istanbul ignore next should not happen */
      default:
        yield* this.pop();
        yield* this.step();
    }
  }
  *blockMap(map2) {
    const it = map2.items[map2.items.length - 1];
    switch (this.type) {
      case "newline":
        this.onKeyLine = false;
        if (it.value) {
          const end2 = "end" in it.value ? it.value.end : void 0;
          const last = Array.isArray(end2) ? end2[end2.length - 1] : void 0;
          if (last?.type === "comment")
            end2?.push(this.sourceToken);
          else
            map2.items.push({ start: [this.sourceToken] });
        } else if (it.sep) {
          it.sep.push(this.sourceToken);
        } else {
          it.start.push(this.sourceToken);
        }
        return;
      case "space":
      case "comment":
        if (it.value) {
          map2.items.push({ start: [this.sourceToken] });
        } else if (it.sep) {
          it.sep.push(this.sourceToken);
        } else {
          if (this.atIndentedComment(it.start, map2.indent)) {
            const prev = map2.items[map2.items.length - 2];
            const end2 = prev?.value?.end;
            if (Array.isArray(end2)) {
              arrayPushArray(end2, it.start);
              end2.push(this.sourceToken);
              map2.items.pop();
              return;
            }
          }
          it.start.push(this.sourceToken);
        }
        return;
    }
    if (this.indent >= map2.indent) {
      const atMapIndent = !this.onKeyLine && this.indent === map2.indent;
      const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
      let start2 = [];
      if (atNextItem && it.sep && !it.value) {
        const nl = [];
        for (let i = 0; i < it.sep.length; ++i) {
          const st = it.sep[i];
          switch (st.type) {
            case "newline":
              nl.push(i);
              break;
            case "space":
              break;
            case "comment":
              if (st.indent > map2.indent)
                nl.length = 0;
              break;
            default:
              nl.length = 0;
          }
        }
        if (nl.length >= 2)
          start2 = it.sep.splice(nl[1]);
      }
      switch (this.type) {
        case "anchor":
        case "tag":
          if (atNextItem || it.value) {
            start2.push(this.sourceToken);
            map2.items.push({ start: start2 });
            this.onKeyLine = true;
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            it.start.push(this.sourceToken);
          }
          return;
        case "explicit-key-ind":
          if (!it.sep && !it.explicitKey) {
            it.start.push(this.sourceToken);
            it.explicitKey = true;
          } else if (atNextItem || it.value) {
            start2.push(this.sourceToken);
            map2.items.push({ start: start2, explicitKey: true });
          } else {
            this.stack.push({
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken], explicitKey: true }]
            });
          }
          this.onKeyLine = true;
          return;
        case "map-value-ind":
          if (it.explicitKey) {
            if (!it.sep) {
              if (includesToken(it.start, "newline")) {
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              } else {
                const start3 = getFirstKeyStartProps(it.start);
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: start3, key: null, sep: [this.sourceToken] }]
                });
              }
            } else if (it.value) {
              map2.items.push({ start: [], key: null, sep: [this.sourceToken] });
            } else if (includesToken(it.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: start2, key: null, sep: [this.sourceToken] }]
              });
            } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
              const start3 = getFirstKeyStartProps(it.start);
              const key = it.key;
              const sep = it.sep;
              sep.push(this.sourceToken);
              delete it.key;
              delete it.sep;
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: start3, key, sep }]
              });
            } else if (start2.length > 0) {
              it.sep = it.sep.concat(start2, this.sourceToken);
            } else {
              it.sep.push(this.sourceToken);
            }
          } else {
            if (!it.sep) {
              Object.assign(it, { key: null, sep: [this.sourceToken] });
            } else if (it.value || atNextItem) {
              map2.items.push({ start: start2, key: null, sep: [this.sourceToken] });
            } else if (includesToken(it.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: [], key: null, sep: [this.sourceToken] }]
              });
            } else {
              it.sep.push(this.sourceToken);
            }
          }
          this.onKeyLine = true;
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs = this.flowScalar(this.type);
          if (atNextItem || it.value) {
            map2.items.push({ start: start2, key: fs, sep: [] });
            this.onKeyLine = true;
          } else if (it.sep) {
            this.stack.push(fs);
          } else {
            Object.assign(it, { key: fs, sep: [] });
            this.onKeyLine = true;
          }
          return;
        }
        default: {
          const bv = this.startBlockValue(map2);
          if (bv) {
            if (bv.type === "block-seq") {
              if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                yield* this.pop({
                  type: "error",
                  offset: this.offset,
                  message: "Unexpected block-seq-ind on same line with key",
                  source: this.source
                });
                return;
              }
            } else if (atMapIndent) {
              map2.items.push({ start: start2 });
            }
            this.stack.push(bv);
            return;
          }
        }
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *blockSequence(seq2) {
    const it = seq2.items[seq2.items.length - 1];
    switch (this.type) {
      case "newline":
        if (it.value) {
          const end2 = "end" in it.value ? it.value.end : void 0;
          const last = Array.isArray(end2) ? end2[end2.length - 1] : void 0;
          if (last?.type === "comment")
            end2?.push(this.sourceToken);
          else
            seq2.items.push({ start: [this.sourceToken] });
        } else
          it.start.push(this.sourceToken);
        return;
      case "space":
      case "comment":
        if (it.value)
          seq2.items.push({ start: [this.sourceToken] });
        else {
          if (this.atIndentedComment(it.start, seq2.indent)) {
            const prev = seq2.items[seq2.items.length - 2];
            const end2 = prev?.value?.end;
            if (Array.isArray(end2)) {
              arrayPushArray(end2, it.start);
              end2.push(this.sourceToken);
              seq2.items.pop();
              return;
            }
          }
          it.start.push(this.sourceToken);
        }
        return;
      case "anchor":
      case "tag":
        if (it.value || this.indent <= seq2.indent)
          break;
        it.start.push(this.sourceToken);
        return;
      case "seq-item-ind":
        if (this.indent !== seq2.indent)
          break;
        if (it.value || includesToken(it.start, "seq-item-ind"))
          seq2.items.push({ start: [this.sourceToken] });
        else
          it.start.push(this.sourceToken);
        return;
    }
    if (this.indent > seq2.indent) {
      const bv = this.startBlockValue(seq2);
      if (bv) {
        this.stack.push(bv);
        return;
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *flowCollection(fc) {
    const it = fc.items[fc.items.length - 1];
    if (this.type === "flow-error-end") {
      let top;
      do {
        yield* this.pop();
        top = this.peek(1);
      } while (top?.type === "flow-collection");
    } else if (fc.end.length === 0) {
      switch (this.type) {
        case "comma":
        case "explicit-key-ind":
          if (!it || it.sep)
            fc.items.push({ start: [this.sourceToken] });
          else
            it.start.push(this.sourceToken);
          return;
        case "map-value-ind":
          if (!it || it.value)
            fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
          else if (it.sep)
            it.sep.push(this.sourceToken);
          else
            Object.assign(it, { key: null, sep: [this.sourceToken] });
          return;
        case "space":
        case "comment":
        case "newline":
        case "anchor":
        case "tag":
          if (!it || it.value)
            fc.items.push({ start: [this.sourceToken] });
          else if (it.sep)
            it.sep.push(this.sourceToken);
          else
            it.start.push(this.sourceToken);
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs = this.flowScalar(this.type);
          if (!it || it.value)
            fc.items.push({ start: [], key: fs, sep: [] });
          else if (it.sep)
            this.stack.push(fs);
          else
            Object.assign(it, { key: fs, sep: [] });
          return;
        }
        case "flow-map-end":
        case "flow-seq-end":
          fc.end.push(this.sourceToken);
          return;
      }
      const bv = this.startBlockValue(fc);
      if (bv)
        this.stack.push(bv);
      else {
        yield* this.pop();
        yield* this.step();
      }
    } else {
      const parent = this.peek(2);
      if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
        yield* this.pop();
        yield* this.step();
      } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
        const prev = getPrevProps(parent);
        const start2 = getFirstKeyStartProps(prev);
        fixFlowSeqItems(fc);
        const sep = fc.end.splice(1, fc.end.length);
        sep.push(this.sourceToken);
        const map2 = {
          type: "block-map",
          offset: fc.offset,
          indent: fc.indent,
          items: [{ start: start2, key: fc, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map2;
      } else {
        yield* this.lineEnd(fc);
      }
    }
  }
  flowScalar(type) {
    if (this.onNewLine) {
      let nl = this.source.indexOf("\n") + 1;
      while (nl !== 0) {
        this.onNewLine(this.offset + nl);
        nl = this.source.indexOf("\n", nl) + 1;
      }
    }
    return {
      type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
  }
  startBlockValue(parent) {
    switch (this.type) {
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return this.flowScalar(this.type);
      case "block-scalar-header":
        return {
          type: "block-scalar",
          offset: this.offset,
          indent: this.indent,
          props: [this.sourceToken],
          source: ""
        };
      case "flow-map-start":
      case "flow-seq-start":
        return {
          type: "flow-collection",
          offset: this.offset,
          indent: this.indent,
          start: this.sourceToken,
          items: [],
          end: []
        };
      case "seq-item-ind":
        return {
          type: "block-seq",
          offset: this.offset,
          indent: this.indent,
          items: [{ start: [this.sourceToken] }]
        };
      case "explicit-key-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent);
        const start2 = getFirstKeyStartProps(prev);
        start2.push(this.sourceToken);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start: start2, explicitKey: true }]
        };
      }
      case "map-value-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent);
        const start2 = getFirstKeyStartProps(prev);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start: start2, key: null, sep: [this.sourceToken] }]
        };
      }
    }
    return null;
  }
  atIndentedComment(start2, indent) {
    if (this.type !== "comment")
      return false;
    if (this.indent <= indent)
      return false;
    return start2.every((st) => st.type === "newline" || st.type === "space");
  }
  *documentEnd(docEnd) {
    if (this.type !== "doc-mode") {
      if (docEnd.end)
        docEnd.end.push(this.sourceToken);
      else
        docEnd.end = [this.sourceToken];
      if (this.type === "newline")
        yield* this.pop();
    }
  }
  *lineEnd(token) {
    switch (this.type) {
      case "comma":
      case "doc-start":
      case "doc-end":
      case "flow-seq-end":
      case "flow-map-end":
      case "map-value-ind":
        yield* this.pop();
        yield* this.step();
        break;
      case "newline":
        this.onKeyLine = false;
      // fallthrough
      case "space":
      case "comment":
      default:
        if (token.end)
          token.end.push(this.sourceToken);
        else
          token.end = [this.sourceToken];
        if (this.type === "newline")
          yield* this.pop();
    }
  }
};

// node_modules/yaml/browser/dist/public-api.js
function parseOptions(options) {
  const prettyErrors = options.prettyErrors !== false;
  const lineCounter = options.lineCounter || prettyErrors && new LineCounter() || null;
  return { lineCounter, prettyErrors };
}
function parseDocument(source2, options = {}) {
  const { lineCounter, prettyErrors } = parseOptions(options);
  const parser = new Parser(lineCounter?.addNewLine);
  const composer = new Composer(options);
  let doc = null;
  for (const _doc of composer.compose(parser.parse(source2), true, source2.length)) {
    if (!doc)
      doc = _doc;
    else if (doc.options.logLevel !== "silent") {
      doc.errors.push(new YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
      break;
    }
  }
  if (prettyErrors && lineCounter) {
    doc.errors.forEach(prettifyError(source2, lineCounter));
    doc.warnings.forEach(prettifyError(source2, lineCounter));
  }
  return doc;
}
function parse(src, reviver, options) {
  let _reviver = void 0;
  if (typeof reviver === "function") {
    _reviver = reviver;
  } else if (options === void 0 && reviver && typeof reviver === "object") {
    options = reviver;
  }
  const doc = parseDocument(src, options);
  if (!doc)
    return null;
  doc.warnings.forEach((warning) => warn(doc.options.logLevel, warning));
  if (doc.errors.length > 0) {
    if (doc.options.logLevel !== "silent")
      throw doc.errors[0];
    else
      doc.errors = [];
  }
  return doc.toJS(Object.assign({ reviver: _reviver }, options));
}
function stringify3(value, replacer, options) {
  let _replacer = null;
  if (typeof replacer === "function" || Array.isArray(replacer)) {
    _replacer = replacer;
  } else if (options === void 0 && replacer) {
    options = replacer;
  }
  if (typeof options === "string")
    options = options.length;
  if (typeof options === "number") {
    const indent = Math.round(options);
    options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
  }
  if (value === void 0) {
    const { keepUndefined } = options ?? replacer ?? {};
    if (!keepUndefined)
      return void 0;
  }
  if (isDocument(value) && !_replacer)
    return value.toString(options);
  return new Document(value, _replacer, options).toString(options);
}

// src/model/frontmatter.ts
var parsedNotes = /* @__PURE__ */ new WeakMap();
function parseNote(file) {
  const cached = parsedNotes.get(file);
  if (cached?.content === file.content) {
    if (cached.note.path !== file.path || cached.note.mtime !== file.mtime) cached.note = { ...cached.note, path: file.path, mtime: file.mtime };
    return cached.note;
  }
  const match = file.content.match(/^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/);
  const frontmatter = match ? parse(match[1]) ?? {} : {};
  const body = match ? file.content.slice(match[0].length) : file.content;
  const note = { ...file, frontmatter: typeof frontmatter === "object" && frontmatter ? frontmatter : {}, body };
  parsedNotes.set(file, { content: file.content, note });
  return note;
}
function parseNotes(files) {
  return files.map(parseNote);
}
function titleFor(note) {
  const title = note.frontmatter.title;
  if (typeof title === "string" && title.trim()) return title.trim();
  return note.path.split("/").pop()?.replace(/\.md$/, "") ?? note.path;
}
async function primeParsedNotes(files, keepGoing = () => true, yieldControl = () => new Promise((resolve) => setTimeout(resolve, 0))) {
  if (!keepGoing()) return false;
  let decoded = 0;
  for (const file of files) {
    const uncached = parsedNotes.get(file)?.content !== file.content;
    if (uncached && decoded >= 24) {
      await yieldControl();
      decoded = 0;
      if (!keepGoing()) return false;
    }
    parseNote(file);
    if (uncached) decoded++;
  }
  return keepGoing();
}

// src/model/data-scope.ts
var DEFAULT_DATA_SCOPE = {
  projectDirectories: [],
  problemDirectories: [],
  taskDirectories: [],
  inputDirectories: [],
  recordDirectories: [],
  writingDirectories: []
};
function normalizeDirectoryList(value) {
  const values = Array.isArray(value) ? value : value.split(",");
  return [...new Set(values.map((item) => item.trim().replace(/^\/+|\/+$/g, "")).filter(Boolean))];
}
function isPathInDirectories(path, directories) {
  const normalizedPath = path.replace(/^\/+/, "");
  return normalizeDirectoryList(directories).some((directory) => normalizedPath === directory || normalizedPath.startsWith(`${directory}/`));
}
function resolveDataScope(scope = {}) {
  return {
    projectDirectories: normalizeDirectoryList(scope.projectDirectories ?? DEFAULT_DATA_SCOPE.projectDirectories),
    problemDirectories: normalizeDirectoryList(scope.problemDirectories ?? DEFAULT_DATA_SCOPE.problemDirectories),
    taskDirectories: normalizeDirectoryList(scope.taskDirectories ?? DEFAULT_DATA_SCOPE.taskDirectories),
    inputDirectories: normalizeDirectoryList(scope.inputDirectories ?? DEFAULT_DATA_SCOPE.inputDirectories),
    writingDirectories: normalizeDirectoryList(scope.writingDirectories ?? DEFAULT_DATA_SCOPE.writingDirectories),
    recordDirectories: normalizeDirectoryList(scope.recordDirectories ?? DEFAULT_DATA_SCOPE.recordDirectories)
  };
}
function allDataDirectories(scope = {}) {
  const resolved = resolveDataScope(scope);
  return normalizeDirectoryList([...resolved.projectDirectories, ...resolved.problemDirectories, ...resolved.taskDirectories, ...resolved.inputDirectories, ...resolved.recordDirectories, ...resolved.writingDirectories]);
}

// src/model/types.ts
function normalizeLink(value) {
  if (typeof value !== "string") return null;
  const match = value.match(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/);
  return (match?.[1] ?? value).replace(/\.md$/, "").trim() || null;
}
function linkMatches(value, path, notes) {
  const normalized = normalizeLink(value);
  if (!normalized) return false;
  const base = path.replace(/\.md$/, "");
  if (normalized === base || normalized === path) return true;
  const target = notes.find((note) => note.path.replace(/\.md$/, "") === normalized || note.path.split("/").pop()?.replace(/\.md$/, "") === normalized);
  return target?.path === path;
}
function resolveProblemScope(project, notes, options = {}) {
  const dataScope = options.problemDirectories ? resolveDataScope(options) : void 0;
  const problems = notes.filter((note) => note.frontmatter.type === "problem" && (!dataScope || isPathInDirectories(note.path, dataScope.problemDirectories)));
  const direct = /* @__PURE__ */ new Set();
  const explicit = Array.isArray(project.frontmatter.problems) ? project.frontmatter.problems : project.frontmatter.problems ? [project.frontmatter.problems] : [];
  for (const problem of problems) {
    if (explicit.some((value) => linkMatches(value, problem.path, notes))) direct.add(problem.path);
  }
  if (!direct.size) {
    const researchQuestion = project.body ?? project.content;
    for (const problem of problems) {
      if (researchQuestion.includes(`[[${problem.path.replace(/\.md$/, "")}]]`) || researchQuestion.includes(`[[${problem.path.split("/").pop()?.replace(/\.md$/, "")}]]`)) direct.add(problem.path);
    }
  }
  const scope = new Set(direct);
  let changed = true;
  while (changed) {
    changed = false;
    for (const problem of problems) {
      if (scope.has(problem.path)) continue;
      const up = problem.frontmatter.up;
      for (const parent of scope) {
        if (linkMatches(up, parent, notes)) {
          scope.add(problem.path);
          changed = true;
          break;
        }
      }
    }
  }
  return scope;
}

// src/model/inbox.ts
var PROCESSED_STATES = ["processed"];
function getInboxCounts(entries) {
  const active = entries.filter((entry) => !entry.archived);
  const processed = active.filter((entry) => entry.status === "processed").length;
  return { pending: active.length - processed, processed, total: active.length };
}
function stringLinks(value) {
  return typeof value === "string" ? [value] : Array.isArray(value) ? value.filter((link) => typeof link === "string") : [];
}
function resolveAssociationPath(link, files) {
  const target = normalizeLink(link);
  if (!target) return void 0;
  const exact = files.find((file) => file.path === target || file.path.replace(/\.md$/, "") === target);
  if (exact) return exact.path;
  const matches = files.filter((file) => file.path.split("/").pop()?.replace(/\.md$/, "") === target);
  return matches.length === 1 ? matches[0].path : void 0;
}
function buildInboxIndex(files, options = {}) {
  return files.filter((file) => !options.inputDirectories || isPathInDirectories(file.path, options.inputDirectories)).flatMap((file) => {
    const note = parseNote(file);
    const fm = note.frontmatter;
    const tags = stringLinks(fm.tags);
    const enrolled = fm.type === "inbox" || typeof fm.processing_status === "string" || fm.pending === true || fm.pending === "true" || fm.review_status === "pending" || tags.some((tag) => tag.replace(/^#/, "") === "pending-discussion");
    const archived = fm.archived === true || fm.archived === "true" || fm.status === "archived";
    if (!enrolled || archived && !options.includeArchived) return [];
    const status = fm.processing_status === "processed" ? "processed" : "pending";
    const projects = [.../* @__PURE__ */ new Set([...stringLinks(fm.project), ...stringLinks(fm.projects)])];
    const bodySummary = (note.body ?? "").split("\n").map((line) => line.trim()).find((line) => line && !line.startsWith("#"));
    return [{
      path: file.path,
      title: titleFor(note),
      kind: ["paper", "idea", "note"].includes(String(fm.input_kind)) ? fm.input_kind : fm.type === "idea" ? "idea" : "note",
      status,
      project: typeof fm.project === "string" ? fm.project : void 0,
      projects,
      problems: [...new Set(stringLinks(fm.problems))],
      sourceValue: typeof fm.source === "string" ? fm.source : void 0,
      summary: typeof fm.summary === "string" ? fm.summary : bodySummary?.slice(0, 240),
      archived,
      searchText: file.content,
      source: { path: file.path, kind: "input" }
    }];
  }).sort((a, b) => a.path.localeCompare(b.path));
}
function inboxForProject(entries, projectPath, problemPaths, files) {
  const problems = new Set(problemPaths);
  return entries.filter((entry) => entry.projects.some((link) => resolveAssociationPath(link, files) === projectPath) || entry.problems.some((link) => {
    const path = resolveAssociationPath(link, files);
    return !!path && problems.has(path);
  }));
}
function filterInbox(entries, filters, files) {
  let filtered = entries;
  const association = filters.association;
  if (association?.kind === "project") filtered = inboxForProject(filtered, association.path, filters.problemPaths ?? [], files);
  else if (association) filtered = filtered.filter((entry) => entry.problems.some((link) => resolveAssociationPath(link, files) === association.path));
  const query = filters.query?.trim().toLocaleLowerCase() ?? "";
  return filtered.filter((entry) => (!filters.view || filters.view === "all" || (filters.view === "pending" ? entry.status === "pending" : PROCESSED_STATES.includes(entry.status))) && (!filters.kind || filters.kind === "all" || entry.kind === filters.kind) && (!query || [entry.title, entry.summary, entry.sourceValue, ...entry.projects, ...entry.problems].some((value) => value?.toLocaleLowerCase().includes(query))));
}

// src/model/research-reasoning.ts
var RESEARCH_DECISIONS = { uncertain: "\u5C1A\u5F85\u5224\u65AD", continue: "\u7EE7\u7EED\u9A8C\u8BC1", revise: "\u4FEE\u6B63\u5224\u65AD", pause: "\u6682\u65F6\u6401\u7F6E", stop: "\u505C\u6B62\u8DEF\u7EBF" };
var REASONING_FIELDS = [["claim", "\u5F85\u68C0\u9A8C\u5224\u65AD"], ["why", "\u4E3A\u4EC0\u4E48\u505A"], ["method", "\u600E\u6837\u9A8C\u8BC1"], ["criteria", "\u5224\u65AD\u6807\u51C6"], ["interpretation", "\u5982\u4F55\u7406\u89E3"], ["next", "\u4E0B\u4E00\u6B65\u4E0E\u7406\u7531"], ["linkReason", "\u627F\u63A5\u7406\u7531"]];
function normalizeReasoning(value) {
  const source2 = value && typeof value === "object" ? value : {};
  const result = {};
  for (const [key] of REASONING_FIELDS) if (typeof source2[key] === "string" && source2[key].trim()) result[key] = normalizeMarkdownText(source2[key]);
  if (typeof source2.decision === "string" && source2.decision in RESEARCH_DECISIONS && source2.decision !== "uncertain") result.decision = source2.decision;
  if (Array.isArray(source2.parents)) {
    const parents = source2.parents.filter((parent) => !!parent && typeof parent.path === "string" && typeof parent.entryId === "string" && typeof parent.blockId === "string");
    if (parents.length) result.parents = [...new Map(parents.map((parent) => [parent.path + "#" + parent.blockId, { path: parent.path, entryId: parent.entryId, blockId: parent.blockId, ...parent.title ? { title: parent.title } : {} }])).values()];
  }
  return result;
}
function hasReasoning(value) {
  return Object.keys(normalizeReasoning(value)).length > 0;
}
function renderReasoning(value, id) {
  const data = normalizeReasoning(value);
  if (!hasReasoning(data)) return "";
  const sections = [];
  for (const [key, label] of REASONING_FIELDS) if (data[key]) sections.push("##### " + label + "\n\n" + nestMarkdownHeadings(data[key], 6));
  if (data.decision) sections.push("##### \u63A8\u8FDB\u51B3\u5B9A\n\n" + RESEARCH_DECISIONS[data.decision]);
  if (data.parents?.length) sections.push("##### \u627F\u63A5\u8BB0\u5F55\n\n" + data.parents.map((parent) => {
    if (!parent.path.endsWith(".md") || /[\r\n\[\]|#]/.test(parent.path) || !/^[A-Za-z0-9-]+$/.test(parent.blockId)) throw new Error("\u627F\u63A5\u8BB0\u5F55\u5F15\u7528\u65E0\u6548\u3002");
    return "- [[" + parent.path.slice(0, -3) + "#^" + parent.blockId + "|" + (parent.title ?? parent.path).replace(/[\r\n\[\]|]/g, " ") + "]]";
  }).join("\n"));
  return "<!-- workbench-reasoning:" + id + " -->\n\n" + sections.join("\n\n") + "\n\n<!-- /workbench-reasoning:" + id + " -->";
}
function readReasoning(raw, id) {
  const block2 = ownedMarkdownBlock(raw, "<!-- workbench-reasoning:" + id + " -->", "<!-- /workbench-reasoning:" + id + " -->");
  if (!block2) return void 0;
  const values = readMarkdownFields(block2.body, 5, [...REASONING_FIELDS, ["decision", "\u63A8\u8FDB\u51B3\u5B9A"], ["parents", "\u627F\u63A5\u8BB0\u5F55"]]);
  const result = {};
  for (const [key] of REASONING_FIELDS) if (values[key]) result[key] = values[key];
  const decision = Object.entries(RESEARCH_DECISIONS).find(([key, label]) => values.decision === key || values.decision === label)?.[0];
  if (decision && decision !== "uncertain") result.decision = decision;
  const parentText = scanMarkdownLines(values.parents ?? "", false).filter((row) => row.plain).map((row) => row.text).join("\n").replace(/<!--[\s\S]*?(?:-->|$)/g, "").replace(/(`+)[\s\S]*?\1/g, "");
  const parents = [...parentText.matchAll(/\[\[([^\]\r\n]+)#\^([A-Za-z0-9-]+)(?:\|([^\]\r\n]+))?\]\]/g)].map((match) => ({ path: match[1].endsWith(".md") ? match[1] : match[1] + ".md", entryId: match[2].startsWith("wb-progress-") ? match[2].slice(12) : match[2], blockId: match[2], title: match[3] }));
  if (parents.length) result.parents = parents;
  return { ...block2, reasoning: normalizeReasoning(result) };
}
function readReasoningRevisions(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item.at === "string").map((item) => ({ at: item.at, reasoning: normalizeReasoning(item.reasoning) })) : [];
}

// src/model/progress-markdown.ts
var aliases = ["Research", "TIL", "\u7814\u7A76\u8BB0\u5F55", "Research Delta"];
var oneLine = (value) => value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
var clean = (value) => value.replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*\n)+/, "").replace(/(?:\n[ \t]*)+$/, "");
var links = (text) => [...new Set([...scanMarkdownLines(text).filter((row) => row.plain).map((row) => row.text.replace(/(`+)[\s\S]*?\1/g, "")).join("\n").matchAll(/!?\[\[([^\]\r\n]+)\]\]/g)].map((match) => normalizeLink(match[0])).filter((value) => !!value))];
var cache = /* @__PURE__ */ new WeakMap();
function sectionName(value) {
  const name = value.trim();
  if (!name || /[\r\n#]/.test(name)) throw new Error("\u7814\u7A76\u8BB0\u5F55\u6807\u9898\u5FC5\u987B\u662F\u5355\u884C\u6807\u9898\uFF0C\u4E0D\u5305\u542B #\u3002");
  return name;
}
function sectionRanges(rows, length, section) {
  const names = /* @__PURE__ */ new Set([section, ...aliases]);
  const result = [];
  for (let index = 0; index < rows.length; index++) {
    const match = markdownHeading(rows[index]);
    if (!match || match[1].length !== 2 || !names.has(markdownHeadingText(match))) continue;
    let end2 = length;
    for (let next = index + 1; next < rows.length; next++) {
      const row = rows[next], boundary = markdownHeading(row);
      if (row.plain && /^> ?\[![\w-]+\][+-]? Investment[ \t]*$/i.test(row.text)) {
        end2 = row.start;
        break;
      }
      if (boundary && boundary[1].length === 3 && markdownHeadingText(boundary) === "Reference") {
        const previous = rows.slice(index + 1, next).filter((item) => item.text.trim()).at(-1);
        end2 = previous?.plain && previous.text.trim() === "---" ? previous.start : row.start;
        break;
      }
      if (boundary && boundary[1].length <= 2) {
        end2 = row.start;
        break;
      }
    }
    result.push({ start: rows[index].end, end: end2, name: markdownHeadingText(match) });
  }
  return result;
}
function sectionRange(rows, length, section) {
  const ranges = sectionRanges(rows, length, section);
  return ranges.find((range) => range.name === section) ?? ranges[0];
}
function nativeBody(body) {
  const rows = scanMarkdownLines(clean(body), false);
  if (rows.at(-1)?.openAfter) throw new Error("\u6B63\u6587\u5B58\u5728\u672A\u95ED\u5408\u7684\u4EE3\u7801\u5757\u6216\u6CE8\u91CA\uFF0C\u8BF7\u5148\u8865\u9F50\u3002");
  const levels = rows.flatMap((row) => {
    const match = markdownHeading(row);
    return match ? [match[1].length] : [];
  });
  const shift = Math.max(0, 5 - Math.min(5, ...levels));
  return rows.map((row) => row.plain ? row.raw.replace(/^( {0,3})(#{1,4})(?=[ \t])/, (_match, spaces, hashes) => spaces + "#".repeat(Math.min(6, hashes.length + shift))) : row.raw).join("");
}
function wiki(reference) {
  if (!reference.path || /[\r\n\[\]|#]/.test(reference.path)) throw new Error("\u5173\u8054\u7B14\u8BB0\u8DEF\u5F84\u65E0\u6CD5\u5199\u6210\u6709\u6548\u53CC\u94FE\u3002");
  return "[[" + reference.path.replace(/\.md$/, "") + "|" + oneLine(reference.title).replace(/[\[\]|]/g, "") + "]]";
}
function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z")) && (/* @__PURE__ */ new Date(value + "T00:00:00Z")).toISOString().slice(0, 10) === value;
}
function metadata(rows, hasHeader) {
  const index = rows.findIndex((row2, index2) => index2 >= (hasHeader ? 1 : 0) && !!row2.text.trim());
  const row = rows[index];
  if (!row?.outside) return void 0;
  const value = /^ {0,3}<!-- workbench-progress (\{.*\}) -->[ \t]*$/.exec(row.text)?.[1];
  try {
    const parsed = value ? JSON.parse(value) : void 0;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) && typeof parsed.id === "string" ? { value: parsed, index } : void 0;
  } catch {
    return void 0;
  }
}
function structuredAssociation(stored, visible) {
  if (typeof stored !== "string" || !stored) return void 0;
  const target = visible ? normalizeLink(visible) : void 0, original = normalizeLink(stored);
  if (!target || target === original || !target.includes("/") && target === original?.split("/").at(-1)) return stored;
  return target + ".md";
}
function parseProgressEntries(file, section = "Research") {
  const previous = cache.get(file);
  if (previous?.content === file.content && previous.section === section) return previous.entries;
  const rows = scanMarkdownLines(file.content), ranges = sectionRanges(rows, file.content.length, section);
  const entries = [];
  if (!ranges.length) {
    cache.set(file, { content: file.content, section, entries });
    return entries;
  }
  for (const range of ranges) {
    let group = "", current;
    const finish = (end2) => {
      if (!current) return;
      const raw = file.content.slice(current.row.start, end2), rawRows = scanMarkdownLines(raw, false);
      const marker2 = metadata(rawRows, true), meta = marker2?.value;
      let last = rawRows.length - 1;
      while (last >= 0 && !rawRows[last].text.trim()) last--;
      const terminal = last >= 0 && rawRows[last].plain ? /^\^(wb-progress-([A-Za-z0-9-]+)|rd-[A-Za-z0-9-]+)[ \t]*$/.exec(rawRows[last].text) : null;
      const bodyRows = rawRows.filter((_row, index) => !(current.level && index === 0) && index !== marker2?.index && !(terminal && index === last));
      let body = clean(bodyRows.map((row) => row.raw).join(""));
      let projectLink;
      if (meta && typeof meta.project === "string" && meta.project) {
        const first = body.split("\n")[0];
        projectLink = /^项目：[ \t]*(\[\[[^\]\r\n]+\]\])[ \t]*$/.exec(first)?.[1];
        if (projectLink) body = clean(body.slice(first.length));
      }
      const groupLink = /^\[\[[^\]\r\n]+\]\]$/.test(current.group) ? current.group : void 0;
      const id = meta && typeof meta.id === "string" ? meta.id : terminal ? terminal[2] ?? terminal[1] : !current.level ? /\^(rd-[A-Za-z0-9-]+)[ \t]*$/.exec(current.row.text)?.[1] : void 0;
      let reasoning, reasoningIssue;
      if (id) {
        try {
          const block2 = readReasoning(body, id);
          if (block2) {
            reasoning = block2.reasoning;
            body = clean(body.slice(0, block2.start) + body.slice(block2.end));
          }
        } catch {
          reasoningIssue = "\u63A8\u7406\u533A\u5757\u9700\u68C0\u67E5";
        }
      }
      const time = /^(\d{2}:\d{2})/.exec(current.text)?.[1];
      const title = meta && meta.associationMode !== "legacy" && typeof meta.title === "string" ? meta.title : current.text.replace(/^\d{2}:\d{2}(?: \(\d+\))?(?: · )?/, "").replace(/^[-*+]\s+/, "").trim();
      const date = meta && typeof meta.date === "string" && validDate(meta.date) ? meta.date : file.path.match(/(?:^|\/)(\d{4}-\d{2}-\d{2})\.md$/)?.[1];
      const inlineId = !current.level ? /\^(rd-[A-Za-z0-9-]+)[ \t]*$/.exec(current.row.text)?.[1] : void 0;
      entries.push({
        path: file.path,
        id: id ?? inlineId,
        blockId: terminal?.[1] ?? inlineId,
        reasoning,
        reasoningIssue,
        reasoningUpdatedAt: typeof meta?.reasoningUpdatedAt === "string" ? meta.reasoningUpdatedAt : void 0,
        reasoningRevisions: readReasoningRevisions(meta?.reasoningRevisions),
        reasoningOrigin: typeof meta?.reasoningOrigin === "string" ? meta.reasoningOrigin : void 0,
        planSource: typeof meta?.planSource === "string" ? meta.planSource : void 0,
        date,
        time,
        title,
        body,
        heading: current.level ? current.text : "",
        line: current.row.line,
        start: current.row.start,
        end: end2,
        group: current.group || void 0,
        links: links(current.group + "\n" + raw),
        explicitAssociations: !!meta && meta.associationMode !== "legacy",
        projectPath: structuredAssociation(meta?.project, projectLink ?? (!meta?.problem ? groupLink : void 0)),
        problemPath: structuredAssociation(meta?.problem, groupLink)
      });
      current = void 0;
    };
    for (const row of rows) {
      if (row.start < range.start || row.start >= range.end) continue;
      const match = markdownHeading(row), level = match?.[1].length, text = match ? markdownHeadingText(match) : "";
      if (level === 3) {
        finish(row.start);
        if (/^\[\[[^\]\r\n]+\]\]$/.test(text) || text === "Research notes") {
          group = text;
          continue;
        }
        group = "";
        current = { row, text, level: 3, group };
        continue;
      }
      if (group && level === 4 && /^\d{2}:\d{2}(?:\s|$)/.test(text)) {
        finish(row.start);
        current = { row, text, level: 4, group };
        continue;
      }
      const legacyRoot = !group && row.plain && /^[-*+] \[\[[^\]\r\n]+\]\](?:.* — |.*\^rd-)/.test(row.text);
      if (legacyRoot) {
        finish(row.start);
        current = { row, text: row.text, level: 0, group: "" };
        continue;
      }
      if (!current && !group && row.plain && row.text.trim() && !/^\[.+\]\(obsidian:\/\/quickadd\?/.test(row.text)) current = { row, text: row.text, level: 0, group: "" };
    }
    finish(range.end);
  }
  cache.set(file, { content: file.content, section, entries });
  return entries;
}
function appendProgressRecord(raw, draft, section = "Research", references = []) {
  const name = sectionName(section);
  if (!/^[A-Za-z0-9-]{6,80}$/.test(draft.id) || !validDate(draft.date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) throw new Error("\u8BB0\u5F55\u6807\u8BC6\u3001\u65E5\u671F\u6216\u65F6\u95F4\u65E0\u6548\u3002");
  if (!draft.body.trim()) throw new Error("\u8BF7\u586B\u5199\u8FDB\u5C55\u6B63\u6587\u3002");
  const body = nativeBody(draft.body), title = oneLine(draft.title);
  const context = [...new Map([...references, ...[draft.project, draft.problem].filter((value) => !!value)].map((value) => [value.path, value])).values()];
  const samePath = (left, right) => left === right || !!left && !!right && resolveAssociationPath(left, context) === right;
  const existing = parseProgressEntries({ path: "", content: raw }, name).find((entry2) => entry2.id === draft.id);
  if (existing) {
    if (existing.body !== body || existing.title !== title || existing.date !== draft.date || existing.time !== draft.time || !samePath(existing.projectPath, draft.project?.path) || !samePath(existing.problemPath, draft.problem?.path) || JSON.stringify(normalizeReasoning(existing.reasoning)) !== JSON.stringify(normalizeReasoning(draft.reasoning))) throw new Error("\u8FD9\u6761\u8BB0\u5F55\u5DF2\u4FDD\u5B58\uFF0C\u5185\u5BB9\u5DF2\u53D8\u5316\uFF1B\u8BF7\u6253\u5F00\u539F\u6587\u4FEE\u6539\u3002");
    return { content: raw, entry: existing };
  }
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  let rows = scanMarkdownLines(raw), range = sectionRange(rows, raw.length, name);
  const insert = (source2, offset2, addition) => {
    const before = source2.slice(0, offset2), after = source2.slice(offset2);
    const separator = before.endsWith(eol + eol) ? "" : before.endsWith(eol) ? eol : eol + eol;
    return before + separator + addition.replace(/\r?\n/g, eol) + eol + eol + after;
  };
  if (!range) {
    const boundary = rows.findIndex((row) => {
      const match = markdownHeading(row);
      return row.plain && (/^> ?\[![\w-]+\][+-]? Investment/.test(row.text) || !!match && (match[1].length === 3 && markdownHeadingText(match) === "Reference" || match[1].length === 2 && markdownHeadingText(match) === "Blockers"));
    });
    let offset2 = boundary < 0 ? raw.length : rows[boundary].start;
    const previous = boundary < 0 ? void 0 : rows.slice(0, boundary).filter((row) => row.text.trim()).at(-1);
    if (previous?.plain && previous.text.trim() === "---") offset2 = previous.start;
    if (rows.filter((row) => row.end <= offset2).at(-1)?.openAfter) throw new Error("\u65E5\u8BB0\u4EE3\u7801\u5757\u6216\u6CE8\u91CA\u672A\u95ED\u5408\uFF0C\u672A\u8FFD\u52A0\u8BB0\u5F55\u3002");
    raw = insert(raw, offset2, "## " + name);
    rows = scanMarkdownLines(raw);
    range = sectionRange(rows, raw.length, name);
  }
  const groupReference = draft.problem ?? draft.project;
  const groupName = groupReference ? wiki(groupReference) : "Research notes";
  const groups = rows.filter((row) => row.start >= range.start && row.start < range.end && markdownHeading(row)?.[1].length === 3);
  const target = groups.find((row) => {
    const text = markdownHeadingText(markdownHeading(row));
    return groupReference ? /^\[\[[^\]\r\n]+\]\]$/.test(text) && resolveAssociationPath(text, context) === groupReference.path : text === groupName;
  });
  const offset = target ? groups.find((row) => row.start > target.start)?.start ?? range.end : range.end;
  if (rows.filter((row) => row.end <= offset).at(-1)?.openAfter) throw new Error("\u65E5\u8BB0\u4EE3\u7801\u5757\u6216\u6CE8\u91CA\u672A\u95ED\u5408\uFF0C\u672A\u8FFD\u52A0\u8BB0\u5F55\u3002");
  const base = draft.time + (title ? " \xB7 " + title : "");
  const headings = new Set(rows.flatMap((row) => {
    const match = markdownHeading(row);
    return match ? [markdownHeadingText(match)] : [];
  }));
  let entryHeading = base, suffix = 1;
  while (headings.has(entryHeading)) entryHeading = base + " (" + ++suffix + ")";
  const meta = JSON.stringify({ id: draft.id, date: draft.date, time: draft.time, title, project: draft.project?.path ?? "", problem: draft.problem?.path ?? "", ...hasReasoning(draft.reasoning) ? { reasoningOrigin: draft.reasoningOrigin ?? "capture", ...draft.planSource ? { planSource: draft.planSource } : {} } : {} }).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
  const entry = ["#### " + entryHeading, "", "<!-- workbench-progress " + meta + " -->", ...draft.project ? ["\u9879\u76EE\uFF1A" + wiki(draft.project), ""] : [], body, ...hasReasoning(draft.reasoning) ? ["", renderReasoning(draft.reasoning, draft.id)] : [], "", "^wb-progress-" + draft.id].join("\n");
  const content = insert(raw, offset, (target ? "" : "### " + groupName + "\n\n") + entry);
  const parsed = parseProgressEntries({ path: "", content }, name).find((entry2) => entry2.id === draft.id);
  if (!parsed) throw new Error("\u65E0\u6CD5\u5B9A\u4F4D\u65B0\u8BB0\u5F55\uFF0C\u672A\u4FDD\u5B58\u3002");
  return { content, entry: parsed };
}
function insertOptionalProgressSection(body, label) {
  const existing = scanMarkdownLines(body, false).find((row) => {
    const match = markdownHeading(row);
    return match?.[1].length === 4 && markdownHeadingText(match) === label;
  });
  if (existing) return { body, cursor: existing.end };
  const prefix = body.trim() ? body + (body.endsWith("\n\n") ? "" : body.endsWith("\n") ? "\n" : "\n\n") : "";
  const result = prefix + "#### " + label + "\n\n";
  return { body: result, cursor: result.length };
}
function cleanOptionalProgressSections(body) {
  const rows = scanMarkdownLines(body, false);
  return clean(rows.filter((row, index) => {
    const match = markdownHeading(row);
    if (!match || match[1].length !== 4 || !["Questions", "Next Steps"].includes(markdownHeadingText(match))) return true;
    for (const next of rows.slice(index + 1)) {
      const boundary = markdownHeading(next);
      if (boundary && boundary[1].length <= 4) break;
      if (next.text.trim()) return true;
    }
    return false;
  }).map((row) => row.raw).join(""));
}
function findProgressEntry(entries, source2, strict = false) {
  let matches = source2.id ? entries.filter((entry) => entry.id === source2.id) : entries.filter((entry) => entry.heading === (source2.heading ?? ""));
  if (!source2.id) {
    const group = matches.filter((entry) => (entry.group ?? "") === (source2.group ?? ""));
    if (group.length) matches = group;
    const unchanged = typeof source2.body === "string" ? matches.filter((entry) => entry.body === source2.body) : [];
    if (unchanged.length) matches = unchanged;
    else if (strict) return void 0;
  }
  if (matches.length > 1) throw new Error("\u5B58\u5728\u91CD\u540D\u8BB0\u5F55\uFF0C\u65E0\u6CD5\u786E\u5B9A\u539F\u6587\u4F4D\u7F6E\uFF1B\u8BF7\u5148\u5728\u539F\u6587\u533A\u5206\u3002");
  return matches[0];
}
function annotateProgressEntry(file, expected, value, options, section = "Research") {
  const entry = findProgressEntry(parseProgressEntries(file, section), expected, true);
  if (!entry) throw new Error("\u8BB0\u5F55\u5DF2\u53D8\u5316\u6216\u5220\u9664\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u540E\u91CD\u8BD5\u3002");
  const state = (entry2) => JSON.stringify([entry2.body, entry2.heading, entry2.group, entry2.date, entry2.time, entry2.title, entry2.projectPath, entry2.problemPath, normalizeReasoning(entry2.reasoning)]);
  if (state(entry) !== state(expected)) throw new Error("\u8BB0\u5F55\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u540E\u91CD\u8BD5\uFF1B\u8F93\u5165\u5DF2\u4FDD\u7559\u3002");
  if (entry.reasoningIssue) throw new Error(entry.reasoningIssue + "\uFF0C\u8BF7\u5148\u68C0\u67E5\u539F\u6587\u3002");
  const reasoning = normalizeReasoning(value), oldReasoning = normalizeReasoning(entry.reasoning);
  if (entry.id && entry.blockId && JSON.stringify(reasoning) === JSON.stringify(oldReasoning)) return { content: file.content, entry };
  const id = entry.id ?? options.id;
  if (!id || !/^[A-Za-z0-9-]{6,80}$/.test(id)) throw new Error("\u8BB0\u5F55\u6807\u8BC6\u65E0\u6548\u3002");
  const eol = file.content.includes("\r\n") ? "\r\n" : "\n";
  let chunk = file.content.slice(entry.start, entry.end);
  const owned = readReasoning(chunk, id);
  if (owned) chunk = chunk.slice(0, owned.start) + chunk.slice(owned.end);
  let rows = scanMarkdownLines(chunk, false);
  const marker2 = metadata(rows, true);
  const revisions = readReasoningRevisions(marker2?.value.reasoningRevisions);
  if (hasReasoning(oldReasoning) && JSON.stringify(oldReasoning) !== JSON.stringify(reasoning)) revisions.push({ at: options.at, reasoning: oldReasoning });
  const meta = { ...marker2?.value ?? {}, id, date: entry.date, reasoningUpdatedAt: options.at, reasoningOrigin: "supplement", ...revisions.length ? { reasoningRevisions: revisions } : {} };
  if (!entry.explicitAssociations) meta.associationMode = "legacy";
  const serialized = "<!-- workbench-progress " + JSON.stringify(meta).replace(/</g, "\\u003c").replace(/>/g, "\\u003e") + " -->";
  if (marker2) {
    const row = rows[marker2.index], indent = /^ */.exec(row.text)[0];
    chunk = chunk.slice(0, row.start) + indent + serialized + row.raw.slice(row.text.length) + chunk.slice(row.end);
  } else {
    const first = rows[0], prefix = chunk.slice(0, first.end);
    chunk = prefix + (prefix.endsWith("\n") ? "" : eol) + (entry.heading ? "" : "  ") + serialized + eol + chunk.slice(first.end);
  }
  const data = renderReasoning(reasoning, id).replace(/\r?\n/g, eol);
  rows = scanMarkdownLines(chunk, false);
  const terminal = entry.blockId ? rows.find((row) => row.plain && row.text.trim() === "^" + entry.blockId) : void 0;
  const offset = terminal?.start ?? chunk.length;
  if (data) {
    const before = chunk.slice(0, offset);
    chunk = before + (before.endsWith(eol + eol) ? "" : eol + eol) + data + eol + eol + chunk.slice(offset);
  }
  if (!entry.blockId) chunk += (chunk.endsWith(eol + eol) ? "" : eol + eol) + "^wb-progress-" + id + eol + eol;
  const content = file.content.slice(0, entry.start) + chunk + file.content.slice(entry.end);
  const updated = findProgressEntry(parseProgressEntries({ path: file.path, content }, section), { id });
  if (!updated || updated.body !== expected.body) throw new Error("\u65E0\u6CD5\u5B89\u5168\u4FDD\u7559\u539F\u8BB0\u5F55\u6B63\u6587\uFF0C\u672A\u4FDD\u5B58\u3002");
  return { content, entry: updated };
}

// src/model/progress-index.ts
function projectProgressRecords(files, projectPath, problemPaths, options) {
  const entities = parseNotes(files).filter((note) => note.frontmatter.type === "project" ? !options.projectDirectories || isPathInDirectories(note.path, options.projectDirectories) : note.frontmatter.type === "problem" && (!options.problemDirectories || isPathInDirectories(note.path, options.problemDirectories)));
  const types = new Map(entities.map((note) => [note.path, note.frontmatter.type]));
  const scope = new Set(problemPaths);
  const result = [];
  for (const file of files) {
    if (options.recordDirectories && !isPathInDirectories(file.path, options.recordDirectories)) continue;
    for (const entry of parseProgressEntries(file, options.progressHeading ?? "Research")) {
      const projectPaths = [], problems = [];
      const candidates = entry.explicitAssociations ? [entry.projectPath, entry.problemPath].filter((value) => !!value) : entry.links;
      for (const link of candidates) {
        const path = resolveAssociationPath(link, entities);
        if (!path) continue;
        const destination = types.get(path) === "project" ? projectPaths : problems;
        if (!destination.includes(path)) destination.push(path);
      }
      if (!options.allRecords && !projectPaths.includes(projectPath) && !problems.some((path) => scope.has(path))) continue;
      const dateField = parseNote(file).frontmatter.date;
      const date = entry.date ?? (typeof dateField === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateField) ? dateField : void 0);
      if (!date) continue;
      const first = entry.body.split("\n").map((line) => line.trim()).find((line) => line && !/^(?:```|~~~)/.test(line)) ?? "\u7814\u7A76\u8FDB\u5C55";
      const title = entry.title || first.replace(/^#{1,6}\s+/, "").slice(0, 100);
      result.push({ path: file.path, title, date, time: entry.time, entryId: entry.id, blockId: entry.blockId, reasoning: entry.reasoning, reasoningUpdatedAt: entry.reasoningUpdatedAt, reasoningRevisions: entry.reasoningRevisions, reasoningOrigin: entry.reasoningOrigin, reasoningIssue: entry.reasoningIssue, planSource: entry.planSource, heading: entry.heading, recordGroup: entry.group, line: entry.line, body: entry.body, projectPaths, problemPaths: problems, source: { path: file.path, kind: "record" } });
    }
  }
  return result.sort((a, b) => (b.date + (b.time ?? "")).localeCompare(a.date + (a.time ?? "")) || b.path.localeCompare(a.path) || (b.line ?? 0) - (a.line ?? 0));
}

// src/model/next-steps.ts
var previews = /* @__PURE__ */ new WeakMap();
function previewFor(note) {
  const cached = previews.get(note);
  if (cached?.content === note.content && cached.body === note.body && cached.summary === note.frontmatter.summary) return cached;
  const lines = sourceLines(note);
  const preview = { content: note.content, body: note.body, summary: note.frontmatter.summary, overview: deriveOverview(note, lines), steps: parseSteps(lines) };
  previews.set(note, preview);
  return preview;
}
function readNextSteps(note) {
  return previewFor(note).steps;
}
function problemOverview(note) {
  return previewFor(note).overview;
}
function sourceLines(note) {
  const body = note.body ?? note.content;
  const offset = note.content.slice(0, note.content.length - body.length).split("\n").length - 1;
  const lines = [];
  let fence = "";
  for (const [index, text] of body.split(/\r?\n/).entries()) {
    const marker2 = text.match(/^[ \t]*(\x60{3,}|~{3,})(.*)$/);
    if (fence) {
      if (marker2 && marker2[1][0] === fence[0] && marker2[1].length >= fence.length && !marker2[2].trim()) fence = "";
      continue;
    }
    if (marker2) {
      fence = marker2[1];
      continue;
    }
    const heading = text.match(/^ {0,3}(#{1,6})[ \t]+(.+)$/);
    lines.push({ text, line: offset + index, heading: heading ? { level: heading[1].length, text: heading[2].replace(/[ \t]+#+[ \t]*$/, "").trim() } : void 0 });
  }
  return lines;
}
function parseSteps(lines) {
  const start2 = lines.findIndex(({ heading }) => heading?.level === 2 && /^(?:Next Steps?|下一步)$/i.test(heading.text));
  if (start2 < 0) return { items: [] };
  const items = [];
  let continuation = false;
  for (const source2 of lines.slice(start2 + 1)) {
    if (source2.heading && source2.heading.level <= 2) break;
    const item = source2.text.match(/^([ \t]*)(?:[-+*]|\d+[.)])[ \t]+(?:\[([ xX])\][ \t]+)?(.+)$/);
    if (item) {
      items.push({ text: item[3].trim(), ...item[2] === void 0 ? {} : { completed: item[2].toLowerCase() === "x" }, depth: Math.floor(item[1].replace(/\t/g, "    ").length / 2), line: source2.line });
      continuation = true;
    } else if (continuation && source2.text.trim() && !source2.heading && items.length) {
      items[items.length - 1].text += " " + source2.text.trim();
    } else if (!source2.text.trim() || source2.heading) continuation = false;
  }
  return { items, heading: lines[start2].heading.text, line: lines[start2].line };
}
function deriveOverview(note, lines) {
  if (typeof note.frontmatter.summary === "string" && note.frontmatter.summary.trim()) return note.frontmatter.summary.trim();
  const start2 = lines.findIndex(({ heading }) => heading?.level === 2 && /^(?:Overview|概述|问题概述)$/i.test(heading.text));
  const candidates = start2 >= 0 ? lines.slice(start2 + 1) : lines;
  const paragraph = [];
  for (const { text, heading } of candidates) {
    if (heading) {
      if (heading.level <= 2 && !(start2 < 0 && heading.level === 1 && !paragraph.length)) break;
      continue;
    }
    if (!text.trim()) {
      if (paragraph.length) break;
      continue;
    }
    if (/^\s*(?:[-+*>]|\d+[.)])\s|^\s*---\s*$/.test(text)) {
      if (paragraph.length) break;
      continue;
    }
    paragraph.push(text.trim());
  }
  return paragraph.join(" ") || void 0;
}

// src/model/project-snapshot.ts
function asString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
function asLinks(value) {
  return Array.isArray(value) ? value.filter((x) => typeof x === "string") : typeof value === "string" ? [value] : [];
}
function source(path, kind, label) {
  return { path, kind, label };
}
function hasTag(note, tag) {
  const tags = asLinks((note.frontmatter ?? {}).tags);
  return tags.some((x) => x.replace(/^#/, "") === tag.replace(/^#/, ""));
}
function isArchived(note) {
  return note.frontmatter.archived === true || note.frontmatter.archived === "true" || note.frontmatter.status === "archived";
}
function goalText(note) {
  const body = note.body ?? "";
  const section = body.match(/^##\s+(?:Goal|Research Question|研究目标)\s*\n([\s\S]*?)(?=^##\s|$)/m)?.[1] ?? body;
  const lines = section.split("\n").map((x) => x.trim()).filter(Boolean);
  return lines.find((x) => !x.startsWith("#") && !x.startsWith("---") && !x.startsWith("-"));
}
function projectSummary(note) {
  return { path: note.path, title: titleFor(note), status: asString(note.frontmatter.status), currentGate: asString(note.frontmatter.current_gate), nextMilestone: asString(note.frontmatter.next_milestone), goal: goalText(note), researchQuestion: asString(note.frontmatter.research_question), paperClaim: asString(note.frontmatter.paper_claim), archived: isArchived(note), searchText: `${note.content}
${asString(note.frontmatter.source) ?? ""}`, source: source(note.path, "project") };
}
function buildProjectIndex(files, options = {}) {
  const dataScope = options.projectDirectories ? resolveDataScope({ projectDirectories: options.projectDirectories }) : void 0;
  const candidates = dataScope ? files.filter((file) => isPathInDirectories(file.path, dataScope.projectDirectories)) : files;
  return parseNotes(candidates).filter((note) => note.frontmatter.type === "project" && (options.includeArchived || !isArchived(note))).map(projectSummary).sort((a, b) => a.path.localeCompare(b.path));
}
function problemSummary(note, focus) {
  const steps = readNextSteps(note);
  return { path: note.path, title: titleFor(note), status: asString(note.frontmatter.status), stage: asString(note.frontmatter.stage), researchRole: asString(note.frontmatter.research_role), tags: asLinks(note.frontmatter.tags), project: asString(note.frontmatter.project), focus: focus.has(note.path), archived: isArchived(note), lastUpdated: asString(note.frontmatter.dateModified) ?? asString(note.frontmatter.updated) ?? asString(note.frontmatter.date), nextSteps: steps.items.map((item) => item.text), nextStepItems: steps.items, nextStepHeading: steps.heading === void 0 ? void 0 : { text: steps.heading, line: steps.line }, summary: problemOverview(note), validationPlan: readValidationPlan(note.content), searchText: note.content, source: source(note.path, "problem") };
}
function buildProjectSnapshot(files, projectPath, options = { includeArchived: true }) {
  const dataScope = resolveDataScope(options);
  const notes = parseNotes(files);
  const project = notes.find((note) => note.path === projectPath);
  if (!project) throw new Error(`Project not found: ${projectPath}`);
  const scope = resolveProblemScope(project, notes, options.problemDirectories ? { problemDirectories: dataScope.problemDirectories } : {});
  const focus = new Set(asLinks(project.frontmatter.focus_problems).map((value) => notes.find((note) => linkMatches(value, note.path, notes))?.path).filter(Boolean));
  const projectSummary2 = projectSummaryFor(project);
  const problems = notes.filter((note) => scope.has(note.path) && (options.includeArchived || !isArchived(note))).map((note) => problemSummary(note, focus));
  const tasks = notes.filter((note) => (!options.taskDirectories || isPathInDirectories(note.path, dataScope.taskDirectories)) && hasTag(note, "task") && asLinks(note.frontmatter.projects).some((value) => linkMatches(value, project.path, notes) || [...scope].some((path) => linkMatches(value, path, notes))) && (options.includeArchived || !isArchived(note))).map((note) => ({ path: note.path, title: titleFor(note), status: asString(note.frontmatter.status), priority: asString(note.frontmatter.priority), due: asString(note.frontmatter.due), projects: asLinks(note.frontmatter.projects), archived: isArchived(note), searchText: note.content, source: source(note.path, "task") }));
  const pendingInputs = inboxForProject(buildInboxIndex(files, { inputDirectories: options.inputDirectories, includeArchived: options.includeArchived }), project.path, [...scope], files).filter((entry) => entry.status === "pending");
  const records = projectProgressRecords(files, project.path, [...scope], options);
  return { schemaVersion: 1, project: projectSummary2, problems, focusProblemPaths: [...focus], tasks, pendingInputs, records, generatedAt: "snapshot" };
}
function projectSummaryFor(note) {
  return projectSummary(note);
}
function buildTimelineEvents(files, snapshot, options = {}) {
  const recordDirectories = options.recordDirectories ? resolveDataScope(options).recordDirectories : void 0;
  const records = snapshot.records.map((record) => ({ path: record.path, title: record.title, date: record.date, time: record.time, entryId: record.entryId, heading: record.heading, line: record.line, recordGroup: record.recordGroup, body: record.body, kind: "record", source: record.source }));
  if (records.length) return records.sort((a, b) => ((b.date ?? "") + (b.time ?? "")).localeCompare((a.date ?? "") + (a.time ?? "")) || (b.line ?? 0) - (a.line ?? 0) || a.path.localeCompare(b.path));
  const paths = /* @__PURE__ */ new Set([snapshot.project.source.path, ...snapshot.problems.map((p) => p.path), ...snapshot.tasks.map((t) => t.path), ...snapshot.pendingInputs.map((p) => p.path)]);
  return files.filter((file) => paths.has(file.path) && (!recordDirectories || !isPathInDirectories(file.path, recordDirectories))).map((file) => ({ path: file.path, title: file.path.split("/").pop()?.replace(/\.md$/, "") ?? file.path, kind: "file-update", label: "\u6587\u4EF6\u66F4\u65B0", date: file.mtime ? new Date(file.mtime).toISOString().slice(0, 10) : void 0, source: source(file.path, "file-update", "\u6587\u4EF6\u66F4\u65B0") })).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.path.localeCompare(b.path));
}
function filterWorkbenchItems(snapshot, query, filters = {}) {
  const q = query.trim().toLocaleLowerCase();
  const match = (value, summary, searchText) => !q || (value ?? "").toLocaleLowerCase().includes(q) || (summary ?? "").toLocaleLowerCase().includes(q) || !!filters.fullText && (searchText ?? "").toLocaleLowerCase().includes(q);
  const values = (selected, value) => !selected?.length || !!value && selected.includes(value);
  const includeArchived = filters.includeArchived ?? false;
  return {
    problems: snapshot.problems.filter((p) => (includeArchived || !p.archived) && match(p.title, [p.summary ?? "", ...p.nextSteps].join("\n"), p.searchText) && values(filters.status, p.status) && values(filters.stage, p.stage) && values(filters.researchRole, p.researchRole) && values(filters.sources, p.source.kind)),
    tasks: snapshot.tasks.filter((t) => (includeArchived || !t.archived) && match(t.title, t.priority, t.searchText) && values(filters.status, t.status) && values(filters.sources, t.source.kind)),
    pendingInputs: snapshot.pendingInputs.filter((i) => (includeArchived || !i.archived) && match(i.title, i.status, i.searchText) && values(filters.status, i.status) && values(filters.sources, i.source.kind))
  };
}

// src/model/view-state.ts
var DEFAULT_WORKBENCH_STATE = {
  panel: "workspace",
  query: "",
  fullText: false,
  problemFilter: "all",
  expandedNextSteps: [],
  status: [],
  stage: [],
  researchRole: [],
  sources: [],
  includeArchived: false,
  density: "comfortable",
  inboxView: "pending",
  inboxKind: "all",
  inboxAssociation: null
};

// src/ui/components/icon.ts
var ICON_PATHS = {
  search: "M11 11l4 4m-2-8a6 6 0 11-12 0 6 6 0 0112 0",
  network: "M5 4h4v4H5zM15 16h4v4h-4zM3 16h4v4H3zM7 8v3h10v5M5 8v3h10",
  flag: "M5 21V4m0 0c5-3 7 3 14 0v9c-7 3-9-3-14 0",
  "clock-3": "M12 6v6l4 2m5-2a9 9 0 11-18 0 9 9 0 0118 0z",
  inbox: "M4 4h16v12H4zM4 14h4l2 3h4l2-3h4",
  "file-text": "M6 3h8l4 4v14H6zM14 3v5h5M9 12h6M9 16h6",
  "layout-dashboard": "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  target: "M12 3v3m0 12v3M3 12h3m12 0h3M12 7a5 5 0 100 10 5 5 0 000-10z",
  "git-branch": "M6 3a2 2 0 100 4 2 2 0 000-4zm12 14a2 2 0 100 4 2 2 0 000-4zM6 7v5a5 5 0 005 5h5",
  "notebook-pen": "M4 4h12v16H4zM8 8h5M8 12h5M15 17l3-3 2 2-3 3-2 .5z",
  plus: "M12 5v14M5 12h14"
};
function renderIcon(parent, name) {
  const wrapper = parent.ownerDocument.createElement("span");
  wrapper.className = "rw-icon";
  wrapper.setAttribute("aria-hidden", "true");
  const svg = parent.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("stroke-width", "1.8");
  const path = parent.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICON_PATHS[name] ?? ICON_PATHS.search);
  svg.appendChild(path);
  wrapper.appendChild(svg);
  parent.appendChild(wrapper);
  return wrapper;
}

// src/ui/components/inbox-notification.ts
function renderInboxBadge(container, count) {
  if (count <= 0) return null;
  const badge = container.createSpan({ cls: "rw-inbox-count", text: count > 99 ? "99+" : String(count) });
  badge.dataset.count = String(count);
  badge.setAttribute("aria-hidden", "true");
  badge.title = `${count} \u6761\u5F85\u5904\u7406\u8D44\u6599`;
  return badge;
}
function renderInboxNotification(container, count, open) {
  const button = container.createEl("button", { cls: "rw-button rw-inbox-notification", attr: { "aria-label": `\u6536\u4EF6\u7BB1\uFF1A${count} \u6761\u5F85\u5904\u7406\u8D44\u6599` } });
  button.type = "button";
  button.title = `${count} \u6761\u8D44\u6599\u7684\u4EF7\u503C\u5C1A\u672A\u5B8C\u5168\u786E\u8BA4\uFF0C\u70B9\u51FB\u67E5\u770B\u5F85\u5904\u7406\u5217\u8868`;
  renderIcon(button, "inbox");
  renderInboxBadge(button, count);
  button.onclick = open;
  return button;
}

// src/ui/components/project-sidebar.ts
function renderProjectSidebar(container, projects, state, actions, pendingCount = 0) {
  const aside = container.createDiv({ cls: "rw-sidebar" });
  const projectGroup = aside.createDiv({ cls: "rw-sidebar-group" });
  projectGroup.createEl("div", { cls: "rw-sidebar-label", text: "\u7814\u7A76\u9879\u76EE" });
  for (const project of projects) {
    const button = projectGroup.createEl("button", { cls: `rw-project-choice ${project.path === state.projectPath ? "is-active" : ""}` });
    const projectIcon = button.createSpan({ cls: "rw-project-choice-icon" });
    renderIcon(projectIcon, "network");
    button.createSpan({ cls: "rw-project-choice-name", text: project.title, attr: { title: project.title } });
    button.createSpan({ cls: "rw-project-choice-arrow", text: "\u203A" });
    button.onclick = () => actions.selectProject(project.path);
    button.oncontextmenu = (event) => {
      event.preventDefault();
      event.stopPropagation();
      actions.projectContextMenu(project.path, event);
    };
  }
  projectGroup.createEl("button", { cls: "rw-sidebar-action", text: "\uFF0B  \u65B0\u5EFA\u9879\u76EE" }).onclick = actions.createProject;
  aside.createDiv({ cls: "rw-sidebar-rule" });
  const nav = aside.createDiv({ cls: "rw-sidebar-nav" });
  const entries = [
    ["workspace", "layout-dashboard", "\u9879\u76EE\u5DE5\u4F5C\u53F0"],
    ["goals", "flag", "\u9636\u6BB5\u76EE\u6807"],
    ["records", "clock-3", "\u8FDB\u5C55\u8BB0\u5F55"],
    ["history", "git-branch", "\u7814\u7A76\u5386\u7A0B"],
    ["inbox", "inbox", "\u6536\u4EF6\u7BB1"],
    ["writing", "notebook-pen", "\u5199\u4F5C"]
  ];
  for (const [panel, icon, label] of entries) {
    const item = nav.createEl("button", { cls: `rw-nav-item ${state.panel === panel ? "is-active" : ""}` });
    item.dataset.panel = panel;
    item.setAttribute("aria-label", label);
    if (panel === "inbox") {
      item.setAttribute("aria-description", `${pendingCount} \u6761\u5F85\u5904\u7406\u8D44\u6599`);
      item.title = `${pendingCount} \u6761\u5F85\u5904\u7406\u8D44\u6599`;
    }
    const navIcon = item.createSpan({ cls: "rw-nav-icon" });
    renderIcon(navIcon, icon);
    item.createSpan({ cls: "rw-nav-label", text: label });
    if (panel === "inbox") renderInboxBadge(item, pendingCount);
    item.onclick = () => panel === "inbox" ? actions.openPendingInbox() : actions.selectPanel(panel);
  }
  aside.createDiv({ cls: "rw-sidebar-spacer" });
  const note = aside.createEl("button", { cls: `rw-nav-item ${state.panel === "project-note" ? "is-active" : ""}` });
  const noteIcon = note.createSpan({ cls: "rw-nav-icon" });
  renderIcon(noteIcon, "file-text");
  note.createSpan({ text: "\u9879\u76EE\u7B14\u8BB0" });
  note.onclick = actions.openProjectNote;
  aside.createEl("small", { cls: "rw-sidebar-hint", text: "\u94FE\u63A5\u5230 Obsidian \u539F\u6587" });
  return aside;
}

// src/ui/components/main-header.ts
var SEARCH_CONTROL_CONTRACT = { inputType: "text", role: "searchbox", iconPointerEvents: "none", iconCount: 1 };
function renderMainHeader(container, context, actions) {
  const header = container.createDiv({ cls: "rw-topbar" });
  const brand = header.createEl("button", { cls: "rw-brand", type: "button", attr: { "aria-label": "\u8FD4\u56DE\u9879\u76EE\u4E3B\u9875", title: "\u8FD4\u56DE\u5F53\u524D\u9879\u76EE\u4E3B\u9875" } });
  const brandIcon = brand.createSpan({ cls: "rw-brand-icon" });
  renderIcon(brandIcon, "network");
  brand.createEl("strong", { text: "\u7814\u7A76\u5DE5\u4F5C\u53F0" });
  brand.onclick = actions.goHome;
  const search = header.createDiv({ cls: "rw-search-wrap" });
  const input = search.createEl("input", { cls: "rw-search", type: SEARCH_CONTROL_CONTRACT.inputType, placeholder: "\u641C\u7D22\u9879\u76EE\u3001\u7814\u7A76\u95EE\u9898\u4E0E\u8D44\u6599", value: context.state.query });
  input.setAttribute("role", SEARCH_CONTROL_CONTRACT.role);
  let composing = false;
  input.addEventListener("compositionstart", () => {
    composing = true;
    input.dataset.composing = "true";
  });
  input.addEventListener("compositionend", () => {
    composing = false;
    delete input.dataset.composing;
    actions.setQuery(input.value);
  });
  input.oninput = (event) => {
    if (!composing && !event.isComposing) actions.setQuery(input.value);
  };
  const searchIcon = search.createSpan({ cls: "rw-search-icon" });
  renderIcon(searchIcon, "search");
  const capture = header.createDiv({ cls: "rw-record-actions" });
  renderInboxNotification(capture, getInboxCounts(context.inbox ?? []).pending, actions.openPendingInbox);
  capture.createEl("button", { cls: "rw-button rw-primary", text: "\uFF0B \u65B0\u589E\u8D44\u6599" }).onclick = () => actions.recordIdea();
  capture.createEl("button", { cls: "rw-button", text: "\u5F15\u7528\u7B14\u8BB0" }).onclick = () => actions.addExistingNote();
  const columns = header.createDiv({ cls: "rw-column-controls", attr: { role: "group", "aria-label": "\u5DE5\u4F5C\u53F0\u680F\u5E03\u5C40" } });
  const navigation = columns.createDiv({ cls: "rw-page-navigation", attr: { role: "group", "aria-label": "\u9875\u9762\u5BFC\u822A" } });
  const back = navigation.createEl("button", { cls: "rw-button", text: "\u2190 \u8FD4\u56DE", type: "button", attr: { "aria-label": "\u8FD4\u56DE\u4E0A\u4E00\u9875" } });
  back.disabled = !context.navigation?.canGoBack;
  back.onclick = actions.goBack;
  const forward = navigation.createEl("button", { cls: "rw-button", text: "\u524D\u8FDB \u2192", type: "button", attr: { "aria-label": "\u524D\u8FDB\u4E00\u9875" } });
  forward.disabled = !context.navigation?.canGoForward;
  forward.onclick = actions.goForward;
  for (const [key, label] of [["left", "\u6536\u8D77\u5BFC\u822A"], ["focus", context.state.panel === "workspace" ? "\u53EA\u770B\u95EE\u9898" : "\u4E13\u6CE8\u4E3B\u533A\u57DF"], ["right", "\u6536\u8D77\u6982\u89C8"]]) {
    if (key === "right" && (context.state.panel !== "workspace" || !context.snapshot)) continue;
    const button = columns.createEl("button", { cls: "rw-button", text: label, type: "button" });
    button.dataset.columnToggle = key;
  }
  return header;
}

// src/ui/components/property-button.ts
function renderPropertyButton(container, options) {
  const value = Array.isArray(options.value) ? options.value.join(", ") : options.value;
  const button = container.createEl("button", { cls: `rw-property-button ${options.className ?? ""}`, text: `${value || `${options.label}\u5F85\u8865\u5145`} \u25BE` });
  button.type = "button";
  button.id = `rw-property-${encodeURIComponent(options.path)}-${options.field}`;
  button.dataset.field = options.field;
  button.setAttribute("aria-label", `\u7F16\u8F91${options.label}\uFF1A${value || "\u672A\u8BBE\u7F6E"}`);
  button.setAttribute("aria-haspopup", "dialog");
  button.onclick = (event) => {
    event.stopPropagation();
    options.onEdit(button);
  };
  return button;
}

// src/model/project-focus.ts
var MAX_PROJECT_FOCUS = 3;
function updateProblemFocus(value, problemPath, focused, files) {
  const current = stringLinks(value);
  const matches = (link) => linkMatches(link, problemPath, files);
  if (!focused) return current.filter((link) => !matches(link));
  if (current.some(matches)) return current;
  const unique = new Set(current.map((link) => {
    const target = normalizeLink(link);
    if (!target) return null;
    const file = files.find((file2) => file2.path.replace(/\.md$/, "") === target || file2.path.split("/").pop()?.replace(/\.md$/, "") === target);
    return file?.path ?? target;
  }).filter(Boolean));
  if (unique.size >= MAX_PROJECT_FOCUS) throw new Error(`\u6BCF\u4E2A\u9879\u76EE\u6700\u591A\u8BBE\u7F6E ${MAX_PROJECT_FOCUS} \u4E2A\u7126\u70B9\u95EE\u9898\uFF0C\u8BF7\u5148\u53D6\u6D88\u4E00\u4E2A\u7126\u70B9\u3002`);
  return [...current, `[[${problemPath}]]`];
}

// src/ui/components/problem-card.ts
var nextCardId = 0;
function renderProblemCard(container, problem, actions, expanded = false) {
  const id = "rw-problem-card-" + ++nextCardId;
  const card = container.createDiv({ cls: "rw-problem-row rw-problem-card" + (problem.focus ? " is-focus" : "") + (problem.archived ? " is-archived" : ""), attr: { role: "article", "aria-labelledby": id } });
  const body = card.createDiv({ cls: "rw-problem-main" });
  const identity = body.createDiv({ cls: "rw-problem-identity" });
  if (problem.focus) identity.createSpan({ cls: "rw-problem-focus-label", text: "\u2605 \u672C\u9636\u6BB5\u5173\u6CE8" });
  const heading = identity.createEl("strong");
  const title = heading.createEl("button", { cls: "rw-problem-title", text: problem.title, type: "button", attr: { id } });
  title.onclick = () => actions.openProblem(problem);
  const status = identity.createDiv({ cls: "rw-property-group" });
  status.createEl("small", { cls: "rw-muted", text: "\u95EE\u9898\u72B6\u6001" });
  renderPropertyButton(status, { path: problem.path, field: "status", label: "\u95EE\u9898\u72B6\u6001", value: problem.status ?? "", className: "rw-status", onEdit: (anchor) => actions.editProperty(problem.path, "problem", "status", anchor) });
  const content = body.createDiv({ cls: "rw-problem-content" });
  const info = content.createDiv({ cls: "rw-problem-info" });
  info.createEl("p", { cls: "rw-problem-summary" + (problem.summary ? "" : " rw-muted"), text: problem.summary ?? "\u6982\u8FF0\u5F85\u8865\u5145" });
  const meta = info.createDiv({ cls: "rw-problem-meta" });
  for (const [field, label, value] of [["stage", "\u7814\u7A76\u9636\u6BB5", problem.stage ?? ""], ["research_role", "\u89D2\u8272", problem.researchRole ?? ""], ["tags", "\u6807\u7B7E", problem.tags ?? []]]) {
    const group = meta.createDiv({ cls: "rw-property-group" });
    group.createEl("small", { cls: "rw-muted", text: label });
    renderPropertyButton(group, { path: problem.path, field, label, value, onEdit: (anchor) => actions.editProperty(problem.path, "problem", field, anchor) });
  }
  const steps = problem.nextStepItems ?? problem.nextSteps.map((text) => ({ text, depth: 0, line: 0, completed: void 0 }));
  const next = content.createDiv({ cls: "rw-next-steps" });
  const nextHead = next.createDiv({ cls: "rw-next-steps-head" });
  nextHead.createEl("strong", { text: "Next Step" });
  const checklist = steps.length > 0 && steps.every((item) => item.completed !== void 0);
  nextHead.createSpan({ cls: "rw-muted", text: checklist ? steps.filter((item) => !item.completed).length + " \u9879\u5F85\u529E \xB7 \u5171 " + steps.length + " \u9879" : "\u5171 " + steps.length + " \u9879" });
  const source2 = nextHead.createEl("button", { cls: "rw-link-button", text: "\u539F\u6587", type: "button", attr: { "aria-label": "\u6253\u5F00 Next Step \u539F\u6587" } });
  source2.dataset.action = "open-next-steps";
  source2.onclick = () => actions.openNextSteps(problem);
  if (!steps.length) next.createEl("p", { cls: "rw-next-steps-empty rw-muted", text: "\u5C1A\u672A\u8BB0\u5F55\u4E0B\u4E00\u6B65" });
  else {
    const list = next.createEl("ul", { cls: "rw-next-steps-list", attr: { id: id + "-steps" } });
    steps.forEach((item, index) => {
      const li = list.createEl("li", { cls: "rw-next-step" + (item.completed ? " is-completed" : "") });
      li.hidden = index >= 3 && !expanded;
      li.style.paddingInlineStart = Math.min(4, item.depth) * 12 + "px";
      if (item.completed === void 0) li.createSpan({ cls: "rw-next-step-bullet", attr: { "aria-hidden": "true" } });
      else {
        const checkbox = li.createEl("input", { cls: "rw-next-step-checkbox", type: "checkbox", attr: { "aria-label": item.completed ? "\u5DF2\u5B8C\u6210" : "\u672A\u5B8C\u6210", title: "\u5728\u539F\u6587\u4E2D\u7F16\u8F91\u5B8C\u6210\u72B6\u6001" } });
        checkbox.checked = item.completed;
        checkbox.disabled = true;
      }
      li.createSpan({ cls: "rw-next-step-text", text: item.text });
    });
    if (steps.length > 3) {
      const toggle = next.createEl("button", { cls: "rw-next-steps-toggle rw-link-button", type: "button", attr: { "aria-controls": list.id } });
      let open = expanded;
      const update = () => {
        toggle.textContent = open ? "\u6536\u8D77\u6E05\u5355" : "\u5C55\u5F00\u5168\u90E8 " + steps.length + " \u9879";
        toggle.setAttribute("aria-expanded", String(open));
      };
      update();
      toggle.dataset.action = "toggle-next-steps";
      toggle.onclick = () => {
        open = !open;
        list.querySelectorAll(".rw-next-step").forEach((li, index) => {
          li.hidden = index >= 3 && !open;
        });
        update();
        actions.setNextStepsExpanded(problem.path, open);
      };
    }
  }
  const footer = card.createDiv({ cls: "rw-problem-footer" });
  footer.createSpan({ cls: "rw-problem-last", text: problem.archived ? "\u5DF2\u5F52\u6863" : problem.lastUpdated ?? "\u5F85\u9996\u6B21\u6574\u7406" });
  const material = footer.createDiv({ cls: "rw-problem-material-actions" });
  const focus = material.createEl("button", { cls: "rw-link-button rw-focus-toggle" + (problem.focus ? " is-active" : ""), text: problem.focus ? "\u2605 \u53D6\u6D88\u7126\u70B9" : "\u2606 \u8BBE\u4E3A\u7126\u70B9", type: "button", attr: { "aria-label": problem.focus ? "\u53D6\u6D88\u7126\u70B9" : "\u8BBE\u4E3A\u7126\u70B9", "aria-pressed": String(problem.focus), title: `\u6BCF\u4E2A\u9879\u76EE\u6700\u591A ${MAX_PROJECT_FOCUS} \u4E2A\u7126\u70B9\u95EE\u9898` } });
  focus.dataset.action = "toggle-focus";
  focus.onclick = () => actions.toggleFocus(problem);
  const plan = material.createEl("button", { cls: "rw-link-button", text: "\u9A8C\u8BC1\u8BA1\u5212", type: "button" });
  plan.onclick = () => actions.editValidationPlan?.(problem.path);
  const record = material.createEl("button", { cls: "rw-link-button", text: "\u8BB0\u5F55\u8FDB\u5C55", type: "button" });
  record.dataset.action = "record-progress";
  record.onclick = () => actions.recordProgress({ problemPath: problem.path });
  const add = material.createEl("button", { cls: "rw-link-button", text: "\uFF0B \u6DFB\u52A0\u8D44\u6599", type: "button" });
  add.dataset.action = "add-material";
  add.onclick = () => actions.recordIdea({ problemPath: problem.path });
  const show = material.createEl("button", { cls: "rw-link-button", text: "\u67E5\u770B\u8D44\u6599", type: "button" });
  show.onclick = () => actions.viewMaterial("problem", problem.path);
  const secondary = footer.createEl("details", { cls: "rw-card-menu" });
  secondary.createEl("summary", { text: "\u66F4\u591A" });
  const menu = secondary.createDiv({ cls: "rw-row-menu" });
  for (const [label, action] of [["\u7F16\u8F91", () => actions.edit(problem.path)], ["\u5F52\u6863", () => actions.archive(problem.path)]]) {
    const button = menu.createEl("button", { text: label, type: "button", attr: { "aria-label": label } });
    button.onclick = () => {
      secondary.open = false;
      action();
    };
  }
  return card;
}

// src/ui/components/problem-table.ts
function getProblemDisplayOrder(problems, filter) {
  const focused = problems.filter((problem) => problem.focus);
  return filter === "focus" ? focused : [...focused, ...problems.filter((problem) => !problem.focus)];
}
function renderProblemTable(container, snapshot, state, actions) {
  const table = container.createDiv({ cls: "rw-problem-table" });
  const problems = getProblemDisplayOrder(snapshot.problems, state.problemFilter);
  if (!problems.length) {
    table.createDiv({ cls: "rw-table-empty", text: "\u5F53\u524D\u7B5B\u9009\u4E0B\u6CA1\u6709\u7814\u7A76\u95EE\u9898" });
    return table;
  }
  for (const problem of problems) renderProblemCard(table, problem, actions, state.expandedNextSteps.includes(problem.path));
  return table;
}

// src/ui/components/focus-panel.ts
function renderFocusPanel(container, snapshot, actions) {
  const card = container.createDiv({ cls: "rw-focus-card" });
  const heading = card.createDiv({ cls: "rw-card-heading" });
  const headingIcon = heading.createSpan({ cls: "rw-card-icon" });
  renderIcon(headingIcon, "flag");
  heading.createEl("strong", { text: "\u672C\u9636\u6BB5\u7126\u70B9" });
  const focused = snapshot.problems.filter((problem) => problem.focus);
  heading.createSpan({ cls: "rw-focus-count rw-muted", text: `${focused.length} / ${MAX_PROJECT_FOCUS}`, attr: { "aria-label": `\u5DF2\u9009 ${focused.length} \u4E2A\u7126\u70B9\uFF0C\u6700\u591A ${MAX_PROJECT_FOCUS} \u4E2A` } });
  if (!focused.length) {
    card.createEl("h3", { cls: "rw-focus-empty-title", text: "\u5C1A\u672A\u8BBE\u7F6E\u7126\u70B9" });
    card.createEl("p", { text: `\u70B9\u51FB\u95EE\u9898\u5361\u7247\u4E0A\u7684\u201C\u8BBE\u4E3A\u7126\u70B9\u201D\uFF0C\u6BCF\u4E2A\u9879\u76EE\u6700\u591A\u9009\u62E9 ${MAX_PROJECT_FOCUS} \u4E2A\u3002` });
  } else for (const problem of focused) {
    card.createEl("h3", { text: problem.title });
    card.createEl("p", { text: problem.summary ?? problem.nextSteps[0] ?? "\u5F53\u524D\u7406\u89E3\u5F85\u8865\u5145" });
  }
  const foot = card.createDiv({ cls: "rw-card-foot" });
  foot.createSpan({ text: snapshot.project.currentGate ?? "\u5F53\u524D\u95E8\u69DB\u5F85\u8865\u5145" });
  foot.createSpan({ text: "\xB7" });
  foot.createSpan({ text: snapshot.project.nextMilestone ?? "\u4E0B\u4E00\u91CC\u7A0B\u7891\u5F85\u8865\u5145" });
  const actionsRow = card.createDiv({ cls: "rw-card-actions", attr: { role: "group", "aria-label": "\u7126\u70B9\u64CD\u4F5C" } });
  const button = actionsRow.createEl("button", { cls: "rw-link-button", text: "\u7F16\u8F91\u9636\u6BB5\u76EE\u6807" });
  button.onclick = actions.openGoals;
  const task = actionsRow.createEl("button", { cls: "rw-link-button", text: "\uFF0B \u6DFB\u52A0\u4E0B\u4E00\u4EFB\u52A1" });
  task.onclick = actions.createTask;
  if (snapshot.tasks.length) {
    const tasks = card.createDiv({ cls: "rw-focus-tasks" });
    tasks.createEl("small", { text: "\u76F8\u5173\u4EFB\u52A1" });
    for (const item of snapshot.tasks.slice(0, 4)) {
      const row = tasks.createDiv({ cls: "rw-focus-task" });
      const open = row.createEl("button", { text: item.title, attr: { title: item.title } });
      open.onclick = () => actions.openTask(item.path);
      const edit = row.createEl("button", { text: "\u7F16\u8F91" });
      edit.onclick = () => actions.editTask(item.path);
    }
  }
  return card;
}

// src/ui/components/recent-timeline.ts
var TIMELINE_ITEM_CONTRACT = { bodyClass: "rw-timeline-body", titleClass: "rw-timeline-title", dateClass: "rw-timeline-date" };
function renderTimeline(container, events, actions) {
  const section = container.createDiv({ cls: "rw-timeline-section" });
  section.createEl("h3", { text: "\u6700\u8FD1\u53D8\u5316" });
  if (!events.length) {
    section.createEl("p", { cls: "rw-muted", text: "\u6682\u65E0\u660E\u786E\u7814\u7A76\u8BB0\u5F55" });
    return section;
  }
  const timeline = section.createDiv({ cls: "rw-timeline" });
  for (const event of events.slice(0, 6)) {
    const item = timeline.createEl("button", { cls: "rw-timeline-item" });
    item.onclick = () => actions.openEvent(event);
    const icon = item.createSpan({ cls: `rw-timeline-icon rw-timeline-${event.kind}` });
    renderIcon(icon, event.kind === "record" ? "notebook-pen" : "clock-3");
    const body = item.createDiv({ cls: TIMELINE_ITEM_CONTRACT.bodyClass });
    body.createEl("strong", { cls: TIMELINE_ITEM_CONTRACT.titleClass, text: event.title, attr: { title: event.title } });
    body.createEl("small", { cls: TIMELINE_ITEM_CONTRACT.dateClass, text: [event.date ?? event.label ?? "\u5F85\u786E\u8BA4\u65E5\u671F", event.time].filter(Boolean).join(" \xB7 ") });
  }
  return section;
}

// src/ui/components/pending-inbox.ts
function renderPendingInbox(container, inputs, actions) {
  inputs = inputs.filter((input) => !input.archived);
  const card = container.createDiv({ cls: "rw-inbox-card" });
  const heading = card.createDiv({ cls: "rw-card-heading" });
  const icon = heading.createSpan({ cls: "rw-card-icon" });
  renderIcon(icon, "inbox");
  heading.createEl("strong", { text: "\u8D44\u6599\u6536\u4EF6\u7BB1" });
  card.createEl("small", { text: `${inputs.length} \u6761\u5F53\u524D\u9879\u76EE\u5F85\u5904\u7406\u8D44\u6599` });
  for (const input of inputs.slice(0, 3)) {
    const row = card.createDiv({ cls: "rw-inbox-item-wrap" });
    row.createEl("button", { cls: "rw-inbox-item", text: input.title, attr: { title: input.title } }).onclick = () => actions.openPending(input);
    const complete = row.createEl("button", { cls: "rw-inbox-mini-action", text: "\u6807\u4E3A\u5DF2\u5904\u7406" });
    complete.title = "\u4EF7\u503C\u5DF2\u786E\u8BA4\u5E76\u6574\u7406\uFF0C\u53EF\u4F5C\u4E3A source \u6EAF\u6E90";
    complete.onclick = () => actions.transitionPending(input, "processed");
  }
  const footer = card.createDiv({ cls: "rw-card-actions", attr: { role: "group", "aria-label": "\u6536\u4EF6\u7BB1\u64CD\u4F5C" } });
  footer.createEl("button", { cls: "rw-link-button", text: "\uFF0B \u65B0\u589E\u8D44\u6599" }).onclick = () => actions.recordIdea();
  footer.createEl("button", { cls: "rw-link-button", text: "\u6253\u5F00\u6536\u4EF6\u7BB1" }).onclick = actions.openInbox;
  return card;
}

// src/ui/components/empty-state.ts
function renderEmptyState(container, kind, actions) {
  const empty = container.createDiv({ cls: "rw-empty-state" });
  const emptyIcon = empty.createSpan({ cls: "rw-empty-icon" });
  renderIcon(emptyIcon, kind === "problem" ? "git-branch" : "search");
  empty.createEl("h3", { text: kind === "problem" ? "\u8FD8\u6CA1\u6709\u5173\u8054\u7814\u7A76\u95EE\u9898" : "\u6CA1\u6709\u5339\u914D\u7ED3\u679C" });
  empty.createEl("p", { text: kind === "problem" ? "\u5148\u65B0\u5EFA\u4E00\u4E2A\u95EE\u9898\uFF0C\u6216\u4ECE\u5DF2\u6709\u95EE\u9898\u4E2D\u9009\u62E9\u5173\u8054\u5230\u5F53\u524D\u9879\u76EE\u3002" : "\u5C1D\u8BD5\u4FEE\u6539\u641C\u7D22\u8BCD\u6216\u7B5B\u9009\u6761\u4EF6\u3002" });
  if (kind === "problem") {
    empty.createEl("button", { cls: "rw-button rw-primary", text: "\uFF0B \u65B0\u5EFA\u95EE\u9898" }).onclick = actions.createProblem;
    empty.createEl("button", { cls: "rw-button", text: "\u4ECE\u5DF2\u6709\u95EE\u9898\u5173\u8054" }).onclick = actions.associateProblem;
  }
  return empty;
}

// src/ui/panels/inbox-panel.ts
var KIND_LABELS = { paper: "\u8BBA\u6587", idea: "\u60F3\u6CD5", note: "\u7B14\u8BB0" };
var STATE_LABELS = { pending: "\u5F85\u5904\u7406", processed: "\u5DF2\u5904\u7406" };
function renderInboxPanel(container, context, actions) {
  const panel = container.createDiv({ cls: "rw-panel rw-inbox-panel" });
  const heading = panel.createDiv({ cls: "rw-section-head" });
  heading.createEl("h2", { text: "\u8D44\u6599\u6536\u4EF6\u7BB1" });
  const capture = heading.createDiv({ cls: "rw-section-actions" });
  capture.createEl("button", { cls: "rw-button rw-primary", text: "\uFF0B \u65B0\u589E\u8D44\u6599" }).onclick = () => actions.recordIdea();
  capture.createEl("button", { cls: "rw-button", text: "\u5F15\u7528\u5DF2\u6709\u7B14\u8BB0" }).onclick = () => actions.addExistingNote();
  panel.createEl("p", { cls: "rw-muted", text: "\u5F85\u5904\u7406\uFF1A\u521D\u6B65\u89C9\u5F97\u6709\u4EF7\u503C\uFF0C\u5C1A\u672A\u5B8C\u5168\u786E\u8BA4\u3002\u5DF2\u5904\u7406\uFF1A\u5DF2\u786E\u8BA4\u4EF7\u503C\u5E76\u6574\u7406\uFF0C\u53EF\u4F5C\u4E3A source \u6EAF\u6E90\u3002" });
  const controls = panel.createDiv({ cls: "rw-inbox-controls" });
  const counts = getInboxCounts(filterInbox(context.entries, { ...context.filters, view: "all" }, context.files));
  for (const [value, label] of [["pending", "\u5F85\u5904\u7406"], ["processed", "\u5DF2\u5904\u7406"], ["all", "\u5168\u90E8"]]) {
    const button = controls.createEl("button", { cls: `rw-filter-tab ${context.filters.view === value ? "is-active" : ""}`, attr: { "aria-label": label } });
    button.dataset.inboxView = value;
    const count = value === "all" ? counts.total : counts[value];
    button.setAttribute("aria-description", `\u5F53\u524D\u8303\u56F4 ${count} \u6761${value === "all" ? "" : label}\u8D44\u6599`);
    button.createSpan({ text: label });
    button.createSpan({ cls: "rw-inbox-tab-count", text: String(value === "all" ? counts.total : counts[value]), attr: { "aria-hidden": "true" } });
    button.onclick = () => actions.setInboxView(value);
  }
  const kind = controls.createEl("select", { attr: { "aria-label": "\u8D44\u6599\u7C7B\u578B\u7B5B\u9009" } });
  for (const [value, label] of [["all", "\u5168\u90E8\u7C7B\u578B"], ["paper", "\u8BBA\u6587"], ["idea", "\u60F3\u6CD5"], ["note", "\u7B14\u8BB0"]]) kind.createEl("option", { value, text: label });
  kind.value = context.filters.kind ?? "all";
  kind.onchange = () => actions.setInboxKind(kind.value);
  if (context.filters.association) {
    const filter = panel.createDiv({ cls: "rw-inbox-scope" });
    filter.createSpan({ text: `\u5173\u8054${context.filters.association.kind === "project" ? "\u9879\u76EE" : "\u95EE\u9898"}\uFF1A${context.filters.association.path}` });
    filter.createEl("button", { cls: "rw-link-button", text: "\u6E05\u9664\u7B5B\u9009" }).onclick = actions.clearInboxAssociation;
  }
  const entries = filterInbox(context.entries, context.filters, context.files);
  for (const entry of entries) {
    const row = panel.createDiv({ cls: "rw-inbox-entry" });
    row.dataset.path = entry.path;
    const identity = row.createDiv({ cls: "rw-inbox-entry-heading" });
    identity.createEl("button", { cls: "rw-inbox-title", text: entry.title }).onclick = () => actions.openPending(entry);
    identity.createEl("small", { cls: "rw-source-tag", text: KIND_LABELS[entry.kind] });
    if (entry.summary) row.createEl("p", { cls: "rw-muted", text: entry.summary });
    const links2 = row.createDiv({ cls: "rw-association-chips" });
    for (const [type, values] of [["\u9879\u76EE", entry.projects], ["\u95EE\u9898", entry.problems]]) for (const value of values) links2.createSpan({ cls: "rw-source-tag", text: `${type}\uFF1A${normalizeLink(value) ?? value}` });
    if (!entry.projects.length && !entry.problems.length) links2.createSpan({ cls: "rw-muted", text: "\u5C1A\u672A\u5173\u8054" });
    if (entry.sourceValue) {
      const source2 = row.createDiv({ cls: "rw-inbox-source" });
      source2.createEl("small", { cls: "rw-muted", text: entry.sourceValue });
      source2.createEl("button", { cls: "rw-link-button", text: "\u6253\u5F00\u6765\u6E90" }).onclick = () => actions.openSource(entry);
    }
    const actionsRow = row.createDiv({ cls: "rw-inbox-entry-actions" });
    actionsRow.createEl("button", { cls: "rw-button", text: "\u5173\u8054\u9879\u76EE / \u95EE\u9898" }).onclick = () => actions.editInputAssociations(entry);
    const status = actionsRow.createEl("select", { attr: { "aria-label": `\u5904\u7406\u72B6\u6001 ${entry.title}` } });
    for (const [value, label] of Object.entries(STATE_LABELS)) status.createEl("option", { value, text: label });
    if (!Object.prototype.hasOwnProperty.call(STATE_LABELS, entry.status)) status.createEl("option", { value: entry.status, text: entry.status });
    status.value = entry.status;
    status.onchange = () => actions.transitionPending(entry, status.value);
  }
  if (!entries.length) panel.createEl("p", { cls: "rw-muted rw-inbox-empty", text: "\u5F53\u524D\u8303\u56F4\u6682\u65E0\u8D44\u6599\uFF0C\u53EF\u4EE5\u65B0\u589E\u6216\u5F15\u7528\u5DF2\u6709\u7B14\u8BB0\u3002" });
  return panel;
}

// src/ui/panels/goals-panel.ts
function renderGoalsPanel(container, snapshot, onEdit, onEditField) {
  const panel = container.createDiv({ cls: "rw-panel rw-goals-panel" });
  panel.createEl("h2", { text: "\u9636\u6BB5\u76EE\u6807" });
  panel.createEl("p", { cls: "rw-panel-lead", text: snapshot.project.goal ?? "\u76EE\u6807\u5F85\u8865\u5145" });
  for (const [field, label, value] of [["current_gate", "\u5F53\u524D\u95E8\u69DB", snapshot.project.currentGate], ["next_milestone", "\u4E0B\u4E00\u91CC\u7A0B\u7891", snapshot.project.nextMilestone]]) {
    const row = panel.createDiv({ cls: "rw-goal-row" });
    row.createEl("small", { text: label });
    if (onEditField) renderPropertyButton(row, { path: snapshot.project.path, field, label, value: value ?? "", onEdit: (anchor) => onEditField(field, anchor) });
    else row.createEl("strong", { text: value ?? "\u5F85\u8865\u5145" });
  }
  panel.createEl("button", { cls: "rw-button", text: "\u7F16\u8F91\u9636\u6BB5\u76EE\u6807" }).onclick = onEdit;
  return panel;
}

// src/ui/panels/records-panel.ts
function renderRecordsPanel(container, snapshot, open, recordProgress) {
  const panel = container.createDiv({ cls: "rw-panel rw-records-panel" });
  const head = panel.createDiv({ cls: "rw-section-head" });
  head.createEl("h2", { text: "\u8FDB\u5C55\u8BB0\u5F55" });
  if (recordProgress) head.createEl("button", { cls: "rw-button rw-primary", text: "\uFF0B \u8BB0\u5F55\u8FDB\u5C55", type: "button" }).onclick = recordProgress;
  panel.createEl("p", { cls: "rw-panel-lead", text: "\u6C47\u603B\u65E5\u8BB0\u4E2D\u4E0E\u5F53\u524D\u9879\u76EE\u6216\u95EE\u9898\u5173\u8054\u7684\u7814\u7A76\u8FDB\u5C55\u3002" });
  for (const record of snapshot.records) {
    const item = panel.createEl("article", { cls: "rw-progress-entry" });
    item.createEl("small", { cls: "rw-muted", text: [record.date ?? "\u65E5\u671F\u5F85\u786E\u8BA4", record.time].filter(Boolean).join(" \xB7 ") });
    item.createEl("h3", { text: record.title });
    if (record.body) {
      const preview = record.body.replace(/!?\[\[([^\]|]+\|)?([^\]]+)\]\]/g, "$2").trim();
      item.createEl("p", { cls: "rw-progress-preview", text: preview.length > 260 ? preview.slice(0, 260) + "\u2026" : preview });
    }
    const source2 = item.createEl("button", { cls: "rw-link-button", text: "\u539F\u6587 / \u4FEE\u6539", type: "button" });
    source2.dataset.action = "open-record";
    source2.onclick = () => open(record);
  }
  if (!snapshot.records.length) panel.createEl("p", { cls: "rw-muted", text: "\u8FD8\u6CA1\u6709\u5173\u8054\u7684\u7814\u7A76\u8FDB\u5C55\u3002" });
  return panel;
}

// src/ui/panels/project-note-panel.ts
function renderProjectNotePanel(container, snapshot, open) {
  const panel = container.createDiv({ cls: "rw-panel rw-project-note-panel" });
  panel.createEl("h2", { text: "\u9879\u76EE\u7B14\u8BB0" });
  panel.createEl("p", { cls: "rw-panel-lead", text: "\u4F7F\u7528 Obsidian \u539F\u751F\u7F16\u8F91\u5668\u9605\u8BFB\u548C\u4FEE\u6539\u9879\u76EE\u6B63\u6587\u3002" });
  panel.createEl("button", { cls: "rw-button rw-primary", text: "\u6253\u5F00\u9879\u76EE\u7B14\u8BB0" }).onclick = open;
  return panel;
}

// src/model/research-history.ts
var cache2 = /* @__PURE__ */ new WeakMap();
function fingerprint(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}
function researchRecordKey(record) {
  return record.path + "#" + (record.blockId ?? (record.entryId ? "id:" + record.entryId : "legacy:" + fingerprint(JSON.stringify([record.recordGroup, record.heading, record.body])) + ":" + record.line));
}
function parentMatches(parent, record) {
  const target = normalizeLink(parent.path), path = record.path.replace(/\.md$/, "");
  return !!target && record.blockId === parent.blockId && (target.includes("/") ? target === path : target === path.split("/").at(-1));
}
function buildResearchHistory(input) {
  const previous = cache2.get(input);
  if (previous) return previous;
  const records = [...Array.isArray(input) ? input : input.records].sort((a, b) => ((a.date ?? "") + (a.time ?? "")).localeCompare((b.date ?? "") + (b.time ?? "")) || a.path.localeCompare(b.path) || (a.line ?? 0) - (b.line ?? 0));
  const counts = /* @__PURE__ */ new Map();
  records.forEach((record) => counts.set(researchRecordKey(record), (counts.get(researchRecordKey(record)) ?? 0) + 1));
  const issues = [];
  const nodes = records.map((record, index) => {
    const key = researchRecordKey(record), duplicate = counts.get(key) > 1;
    const missing = [["claim", "\u5F85\u68C0\u9A8C\u5224\u65AD"], ["why", "\u4E3A\u4EC0\u4E48\u505A"], ["method", "\u600E\u6837\u9A8C\u8BC1"], ["interpretation", "\u5982\u4F55\u7406\u89E3"], ["next", "\u4E0B\u4E00\u6B65"]].filter(([field]) => !record.reasoning?.[field]).map(([, label]) => label);
    const actual = duplicate ? key + "@" + index : key;
    if (duplicate) issues.push({ key: actual, message: "\u8BB0\u5F55\u6807\u8BC6\u91CD\u590D\uFF0C\u8BF7\u68C0\u67E5\u539F\u6587\u3002" });
    if (record.reasoningIssue) issues.push({ key: actual, message: record.reasoningIssue });
    const consistent = !!record.entryId && !!record.blockId && (record.blockId.startsWith("wb-progress-") ? record.blockId === "wb-progress-" + record.entryId : record.blockId === record.entryId);
    if (record.entryId && record.blockId && !consistent) issues.push({ key: actual, message: "\u8BB0\u5F55\u6807\u8BC6\u4E0E\u539F\u6587\u533A\u5757\u4E0D\u4E00\u81F4\uFF0C\u8BF7\u68C0\u67E5\u539F\u6587\u3002" });
    return { key: actual, record, lane: 0, missing, eligibleParent: consistent && !duplicate };
  });
  const lookup = /* @__PURE__ */ new Map();
  for (const node of nodes) for (const source2 of [node.record.path.replace(/\.md$/, ""), node.record.path.split("/").at(-1).replace(/\.md$/, "")]) {
    const key = source2 + "#" + node.record.blockId, list = lookup.get(key) ?? [];
    if (!list.includes(node)) list.push(node);
    lookup.set(key, list);
  }
  const edges = [];
  const relationships = /* @__PURE__ */ new Set();
  for (const node of nodes) for (const parent of node.record.reasoning?.parents ?? []) {
    const matches = lookup.get(normalizeLink(parent.path) + "#" + parent.blockId) ?? [];
    if (matches.length !== 1 || !matches[0].eligibleParent) {
      issues.push({ key: node.key, message: matches.length > 1 ? "\u627F\u63A5\u8BB0\u5F55\u6807\u8BC6\u4E0D\u660E\u786E\u3002" : "\u627F\u63A5\u8BB0\u5F55\u672A\u627E\u5230\u6216\u5DF2\u79BB\u5F00\u914D\u7F6E\u8303\u56F4\u3002" });
      continue;
    }
    const relationship = JSON.stringify([matches[0].key, node.key]);
    if (relationships.has(relationship)) continue;
    relationships.add(relationship);
    edges.push({ from: matches[0].key, to: node.key, reason: node.record.reasoning?.linkReason || "\u627F\u63A5\u7406\u7531\u5F85\u8865" });
  }
  const children = /* @__PURE__ */ new Map();
  for (const edge of edges) {
    const list = children.get(edge.from) ?? [];
    if (!list.includes(edge.to)) list.push(edge.to);
    children.set(edge.from, list);
  }
  const indegree = new Map(nodes.map((node) => [node.key, 0]));
  const firstParent = /* @__PURE__ */ new Map();
  for (const edge of edges) {
    indegree.set(edge.to, indegree.get(edge.to) + 1);
    if (!firstParent.has(edge.to)) firstParent.set(edge.to, edge.from);
  }
  const ready = nodes.filter((node) => !indegree.get(node.key)).map((node) => node.key);
  let visited = 0;
  for (let index = 0; index < ready.length; index++) {
    visited++;
    for (const child of children.get(ready[index]) ?? []) {
      indegree.set(child, indegree.get(child) - 1);
      if (!indegree.get(child)) ready.push(child);
    }
  }
  if (visited !== nodes.length) issues.push({ key: "", message: "\u627F\u63A5\u5173\u7CFB\u5B58\u5728\u5FAA\u73AF\uFF0C\u8BF7\u68C0\u67E5\u76F8\u5173\u8BB0\u5F55\u3002" });
  const placed = /* @__PURE__ */ new Map();
  for (const node of nodes) {
    const parent = firstParent.get(node.key);
    if (parent && placed.has(parent)) node.lane = (placed.get(parent).lane + (children.get(parent)?.indexOf(node.key) ?? 0)) % 3;
    placed.set(node.key, node);
  }
  const model = { nodes, edges, issues };
  cache2.set(input, model);
  return model;
}
function researchHistoryPage(model, page, size = 40) {
  const totalPages = Math.max(1, Math.ceil(model.nodes.length / size)), current = Math.max(0, Math.min(totalPages - 1, Math.floor(page)));
  const end2 = model.nodes.length - current * size, start2 = Math.max(0, end2 - size);
  return { nodes: model.nodes.slice(start2, end2), start: start2, end: end2, page: current, totalPages };
}
function validateResearchParents(source2, parents, records) {
  const model = buildResearchHistory(records), sourceKey = source2 ? researchRecordKey(source2) : void 0;
  const selected = [];
  for (const parent of parents) {
    const candidates = model.nodes.filter((node) => parentMatches(parent, node.record));
    if (candidates.length !== 1 || !candidates[0].eligibleParent) throw new Error("\u627F\u63A5\u8BB0\u5F55\u5DF2\u53D8\u5316\u6216\u7F3A\u5C11\u7A33\u5B9A\u6807\u8BC6\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002");
    if (candidates[0].key === sourceKey) throw new Error("\u8BB0\u5F55\u4E0D\u80FD\u627F\u63A5\u81EA\u8EAB\u3002");
    selected.push(candidates[0].key);
  }
  if (!sourceKey) return;
  const reachable = /* @__PURE__ */ new Set(), pending = [sourceKey];
  const children = /* @__PURE__ */ new Map();
  for (const edge of model.edges) if (edge.to !== sourceKey) {
    const list = children.get(edge.from) ?? [];
    list.push(edge.to);
    children.set(edge.from, list);
  }
  for (let index = 0; index < pending.length; index++) for (const child of children.get(pending[index]) ?? []) if (!reachable.has(child)) {
    reachable.add(child);
    pending.push(child);
  }
  if (selected.some((key) => reachable.has(key))) throw new Error("\u8FD9\u4E2A\u627F\u63A5\u5173\u7CFB\u4F1A\u5F62\u6210\u5FAA\u73AF\uFF0C\u8BF7\u9009\u62E9\u66F4\u65E9\u7684\u4F9D\u636E\u3002");
}

// src/ui/components/research-graph.ts
function renderResearchGraph(container, model, nodes, selected, zoom, mode, select) {
  const viewport = container.createDiv({ cls: "rw-history-viewport" });
  const canvas = viewport.createDiv({ cls: "rw-history-canvas" });
  canvas.dataset.mode = mode;
  canvas.style.setProperty("--rw-history-zoom", String(zoom));
  const svg = canvas.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("rw-history-edges");
  svg.setAttribute("aria-hidden", "true");
  canvas.append(svg);
  const defs = canvas.ownerDocument.createElementNS(svg.namespaceURI, "defs");
  const marker2 = canvas.ownerDocument.createElementNS(svg.namespaceURI, "marker");
  const markerId = "rw-arrow-" + Math.random().toString(36).slice(2);
  marker2.setAttribute("id", markerId);
  marker2.setAttribute("viewBox", "0 0 10 10");
  marker2.setAttribute("refX", "9");
  marker2.setAttribute("refY", "5");
  marker2.setAttribute("markerWidth", "7");
  marker2.setAttribute("markerHeight", "7");
  marker2.setAttribute("orient", "auto-start-reverse");
  const arrow = canvas.ownerDocument.createElementNS(svg.namespaceURI, "path");
  arrow.setAttribute("d", "M 0 0 L 10 5 L 0 10 z");
  marker2.append(arrow);
  defs.append(marker2);
  svg.append(defs);
  const buttons = /* @__PURE__ */ new Map();
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index], record = node.record;
    const button = canvas.createEl("button", { cls: "rw-history-node", type: "button" });
    button.dataset.recordKey = node.key;
    button.dataset.legacy = String(!node.eligibleParent);
    button.style.gridRow = String(index + 1);
    button.style.gridColumn = mode === "list" ? "1" : String(node.lane + 1);
    button.setAttribute("aria-pressed", String(node.key === selected));
    button.createEl("small", { cls: "rw-muted", text: [record.date ?? "\u65E5\u671F\u5F85\u786E\u8BA4", record.time].filter(Boolean).join(" \xB7 ") });
    button.createEl("strong", { text: record.title });
    button.createSpan({ cls: "rw-history-decision", text: RESEARCH_DECISIONS[record.reasoning?.decision ?? "uncertain"] });
    if (node.missing.length) button.createEl("small", { cls: "rw-history-missing", text: "\u5F85\u8865\uFF1A" + node.missing.join("\u3001") });
    button.onclick = () => select(node.key);
    buttons.set(node.key, button);
  }
  let frame, disposed = false;
  const paths = /* @__PURE__ */ new Map();
  const visibleEdges = model.edges.filter((edge) => buttons.has(edge.from) && buttons.has(edge.to));
  for (const edge of visibleEdges) {
    const path = canvas.ownerDocument.createElementNS(svg.namespaceURI, "path");
    path.dataset.historyEdge = "";
    path.dataset.from = edge.from;
    path.dataset.to = edge.to;
    path.setAttribute("marker-end", "url(#" + markerId + ")");
    svg.append(path);
    paths.set(edge.from + "\u2192" + edge.to, path);
  }
  let current = selected;
  const labels2 = [];
  const draw = () => {
    frame = void 0;
    if (disposed) return;
    labels2.splice(0).forEach((label) => label.remove());
    const base = canvas.getBoundingClientRect();
    svg.setAttribute("width", String(canvas.scrollWidth));
    svg.setAttribute("height", String(canvas.scrollHeight));
    for (const edge of visibleEdges) {
      const path = paths.get(edge.from + "\u2192" + edge.to);
      if (!path) continue;
      const a = buttons.get(edge.from).getBoundingClientRect(), b = buttons.get(edge.to).getBoundingClientRect();
      const x1 = a.left - base.left + a.width / 2, y1 = a.bottom - base.top + 3, x2 = b.left - base.left + b.width / 2, y2 = b.top - base.top - 4;
      const gutter = Math.max(a.right, b.right) - base.left + 14;
      path.setAttribute("d", Math.abs(x1 - x2) < 1 && Math.abs(y2 - y1) > a.height ? `M ${x1} ${y1} H ${gutter} V ${y2 - 12} H ${x2} V ${y2}` : `M ${x1} ${y1} C ${x1} ${y1 + 15}, ${x2} ${y2 - 15}, ${x2} ${y2}`);
      path.classList.toggle("is-selected", edge.to === current || edge.from === current);
      if (edge.to === current && mode === "graph") {
        const label = canvas.ownerDocument.createElementNS(svg.namespaceURI, "text");
        label.setAttribute("x", String(x2 + 5));
        label.setAttribute("y", String(y2 - 9));
        label.textContent = edge.reason.length > 24 ? edge.reason.slice(0, 24) + "\u2026" : edge.reason;
        svg.append(label);
        labels2.push(label);
      }
    }
  };
  const schedule = () => {
    if (!disposed && frame === void 0) {
      const request = canvas.ownerDocument.defaultView?.requestAnimationFrame;
      if (request) frame = request.call(canvas.ownerDocument.defaultView, draw);
      else draw();
    }
  };
  const observer = typeof ResizeObserver === "undefined" ? void 0 : new ResizeObserver(schedule);
  observer?.observe(canvas);
  buttons.forEach((button) => observer?.observe(button));
  schedule();
  const reveal = (key) => {
    const button = buttons.get(key);
    if (!button) return;
    const top = button.offsetTop, left = button.offsetLeft;
    if (top < viewport.scrollTop || top + button.offsetHeight > viewport.scrollTop + viewport.clientHeight) viewport.scrollTop = Math.max(0, top - (viewport.clientHeight - button.offsetHeight) / 2);
    if (left < viewport.scrollLeft || left + button.offsetWidth > viewport.scrollLeft + viewport.clientWidth) viewport.scrollLeft = Math.max(0, left - (viewport.clientWidth - button.offsetWidth) / 2);
  };
  return {
    select: (key) => {
      current = key;
      buttons.forEach((button, id) => button.setAttribute("aria-pressed", String(id === key)));
      reveal(key);
      schedule();
    },
    dispose: () => {
      disposed = true;
      observer?.disconnect();
      if (frame !== void 0) canvas.ownerDocument.defaultView?.cancelAnimationFrame(frame);
    }
  };
}

// src/ui/panels/research-history-panel.ts
function renderResearchHistoryPanel(container, snapshot, state, actions) {
  const panel = container.createDiv({ cls: "rw-panel rw-history-panel" });
  let graph;
  const update = (patch) => {
    Object.assign(state, patch);
    actions.setHistoryState?.({ ...state });
  };
  const model = buildResearchHistory(snapshot), byKey = new Map(model.nodes.map((node) => [node.key, node]));
  const field = (parent, label, value) => {
    const section = parent.createEl("section", { cls: "rw-history-field" });
    section.createEl("h4", { text: label });
    section.createEl("p", { cls: value ? "" : "rw-muted", text: value || "\u5F85\u8865\u5145" });
  };
  const draw = () => {
    const active = panel.ownerDocument.activeElement;
    const focused = active && panel.contains(active) ? active.dataset.historyControl : void 0;
    const restoreFocus = () => {
      if (!focused) return;
      const control = panel.querySelector('[data-history-control="' + focused + '"]');
      if (control && !control.disabled) control.focus({ preventScroll: true });
      else panel.querySelector("[data-record-key][aria-pressed=true]")?.focus({ preventScroll: true });
    };
    graph?.dispose();
    panel.empty();
    const head = panel.createDiv({ cls: "rw-section-head" });
    head.createEl("h2", { text: "\u7814\u7A76\u5386\u7A0B" });
    head.createEl("button", { cls: "rw-button rw-primary", text: "\uFF0B \u8BB0\u5F55\u8FDB\u5C55" }).onclick = () => actions.recordProgress?.();
    const anchor = panel.createDiv({ cls: "rw-history-anchor" });
    field(anchor, "\u5F53\u524D\u6838\u5FC3\u7814\u7A76\u95EE\u9898", snapshot.project.researchQuestion);
    field(anchor, "\u6682\u5B9A\u8BBA\u6587\u8D21\u732E", snapshot.project.paperClaim);
    if (snapshot.project.goal) field(anchor, "\u9879\u76EE\u76EE\u6807", snapshot.project.goal);
    anchor.createEl("button", { cls: "rw-link-button", text: "\u7F16\u8F91\u7814\u7A76\u65B9\u5411" }).onclick = () => actions.editResearchAnchor?.();
    panel.createEl("p", { cls: "rw-panel-lead", text: "\u6BCF\u4E2A\u8282\u70B9\u662F\u4E00\u8F6E\u7814\u7A76\u8BB0\u5F55\uFF1B\u7BAD\u5934\u53EA\u8868\u793A\u660E\u786E\u8BB0\u5F55\u7684\u627F\u63A5\u5173\u7CFB\u3002\u6309\u65E5\u671F\u6392\u5217\u4E0D\u4EE3\u8868\u56E0\u679C\u3002" });
    const tools = panel.createDiv({ cls: "rw-history-tools" });
    const filterLabel = tools.createEl("label", { text: "\u95EE\u9898 " });
    const filter = filterLabel.createEl("select");
    filter.setAttribute("aria-label", "\u6309\u95EE\u9898\u67E5\u770B\u5386\u7A0B");
    filter.dataset.historyControl = "problem-filter";
    filter.createEl("option", { value: "", text: "\u5168\u90E8\u95EE\u9898" });
    snapshot.problems.forEach((problem) => filter.createEl("option", { value: problem.path, text: problem.title }));
    filter.value = state.problemPath ?? "";
    filter.onchange = () => {
      update({ problemPath: filter.value, page: 0, selectedKey: void 0 });
      draw();
    };
    if (state.problemPath) tools.createEl("button", { cls: "rw-button", text: "\u7F16\u8F91\u9A8C\u8BC1\u8BA1\u5212" }).onclick = () => actions.editValidationPlan?.(state.problemPath);
    for (const [mode, label] of [["graph", "\u56FE\u8C31"], ["list", "\u5217\u8868"]]) {
      const button = tools.createEl("button", { cls: "rw-button", text: label });
      button.dataset.historyControl = "mode-" + mode;
      button.setAttribute("aria-pressed", String((state.mode ?? "graph") === mode));
      button.onclick = () => {
        update({ mode });
        draw();
      };
    }
    for (const [text, change] of [["\u7F29\u5C0F", -0.1], ["\u653E\u5927", 0.1]]) {
      const button = tools.createEl("button", { cls: "rw-button", text });
      button.dataset.historyControl = change < 0 ? "zoom-out" : "zoom-in";
      button.onclick = () => {
        update({ zoom: Math.round(Math.max(0.8, Math.min(1.5, (state.zoom ?? 1) + change)) * 10) / 10 });
        draw();
      };
    }
    tools.createSpan({ cls: "rw-muted", text: Math.round((state.zoom ?? 1) * 100) + "%" });
    const filtered = state.problemPath ? { ...model, nodes: model.nodes.filter((node) => node.record.problemPaths?.includes(state.problemPath)) } : model;
    const page = researchHistoryPage(filtered, state.page ?? 0);
    update({ page: page.page });
    const paging = panel.createDiv({ cls: "rw-history-tools" });
    paging.createSpan({ cls: "rw-muted", text: `${filtered.nodes.length} \u8F6E \xB7 \u7B2C ${page.page + 1} / ${page.totalPages} \u9875 \xB7 \u6BCF\u9875\u6700\u591A 40 \u8F6E` });
    for (const [text, value, disabled] of [["\u8F83\u65B0\u8BB0\u5F55", page.page - 1, page.page === 0], ["\u8F83\u65E9\u8BB0\u5F55", page.page + 1, page.page === page.totalPages - 1]]) {
      const button = paging.createEl("button", { cls: "rw-button", text });
      button.dataset.historyControl = text === "\u8F83\u65B0\u8BB0\u5F55" ? "newer-page" : "older-page";
      button.disabled = disabled;
      button.onclick = () => {
        update({ page: value, selectedKey: void 0 });
        draw();
      };
    }
    if (!page.nodes.length) {
      panel.createEl("p", { cls: "rw-muted", text: "\u5C1A\u65E0\u5173\u8054\u8BB0\u5F55\u3002\u8BB0\u5F55\u8FDB\u5C55\u540E\u53EF\u5728\u8FD9\u91CC\u4E32\u8054\u7814\u7A76\u5224\u65AD\u4E0E\u8BC1\u636E\u3002" });
      restoreFocus();
      return;
    }
    const selected = page.nodes.find((node) => node.key === state.selectedKey) ?? page.nodes.at(-1);
    update({ selectedKey: selected.key });
    if (model.issues.length) {
      const issues = panel.createEl("details", { cls: "rw-history-issues" });
      issues.createEl("summary", { text: `${model.issues.length} \u9879\u539F\u6587\u5173\u7CFB\u9700\u8981\u68C0\u67E5` });
      model.issues.forEach((issue) => issues.createEl("p", { text: issue.message }));
    }
    const layout = panel.createDiv({ cls: "rw-history-layout" });
    const graphArea = layout.createDiv({ cls: "rw-history-graph-area" });
    const detail = layout.createDiv({ cls: "rw-history-details" });
    detail.setAttribute("aria-live", "polite");
    const navigateParent = (node) => {
      const index = model.nodes.findIndex((candidate) => candidate.key === node.key);
      update({ problemPath: "", selectedKey: node.key, page: Math.floor((model.nodes.length - 1 - index) / 40) });
      draw();
    };
    const show = (node) => {
      update({ selectedKey: node.key });
      graph?.select(node.key);
      detail.empty();
      const record = node.record;
      detail.createEl("h3", { text: record.title });
      detail.createEl("small", { cls: "rw-muted", text: [record.date, record.time, RESEARCH_DECISIONS[record.reasoning?.decision ?? "uncertain"]].filter(Boolean).join(" \xB7 ") });
      if (record.reasoningUpdatedAt) detail.createEl("p", { cls: "rw-muted", text: "\u4E8B\u540E\u8865\u5145\u4E8E " + record.reasoningUpdatedAt });
      else if (record.reasoningOrigin === "capture") detail.createEl("p", { cls: "rw-muted", text: "\u8BB0\u5F55\u65F6\u4FDD\u5B58\u7684\u7814\u7A76\u80CC\u666F" + (record.planSource ? " \xB7 \u9A8C\u8BC1\u8BA1\u5212\u5FEB\u7167\uFF1A" + record.planSource : "") });
      field(detail, "\u5F85\u68C0\u9A8C\u5224\u65AD", record.reasoning?.claim);
      field(detail, "\u4E3A\u4EC0\u4E48\u505A", record.reasoning?.why);
      field(detail, "\u600E\u6837\u9A8C\u8BC1", record.reasoning?.method);
      field(detail, "\u89C2\u5BDF\u4E0E\u7ED3\u679C", record.body);
      field(detail, "\u5982\u4F55\u7406\u89E3", record.reasoning?.interpretation);
      field(detail, "\u4E0B\u4E00\u6B65\u4E0E\u7406\u7531", record.reasoning?.next);
      field(detail, "\u5224\u65AD\u6807\u51C6", record.reasoning?.criteria);
      if (record.reasoning?.parents?.length) {
        const parents = detail.createEl("section", { cls: "rw-history-field" });
        parents.createEl("h4", { text: "\u627F\u63A5\u4F9D\u636E" });
        for (const parent of record.reasoning.parents) {
          const edge = model.edges.find((edge2) => edge2.to === node.key && byKey.get(edge2.from)?.record.blockId === parent.blockId && (parent.path.includes("/") ? byKey.get(edge2.from)?.record.path.replace(/\.md$/, "") === parent.path.replace(/\.md$/, "") : byKey.get(edge2.from)?.record.path.split("/").at(-1)?.replace(/\.md$/, "") === parent.path.replace(/\.md$/, "")));
          const target = edge && byKey.get(edge.from);
          const button = parents.createEl("button", { cls: "rw-link-button", text: parent.title ?? target?.record.title ?? parent.path });
          button.onclick = () => {
            if (target) navigateParent(target);
          };
          button.disabled = !target;
        }
        field(parents, "\u627F\u63A5\u7406\u7531", record.reasoning.linkReason);
      }
      if (record.reasoningRevisions?.length) {
        const revisions = detail.createEl("details");
        revisions.createEl("summary", { text: "\u63A8\u7406\u8865\u5145\u5386\u53F2 \xB7 " + record.reasoningRevisions.length });
        for (const revision of record.reasoningRevisions) {
          const item = revisions.createEl("article", { cls: "rw-history-revision" });
          item.createEl("strong", { text: revision.at });
          for (const [key, label] of REASONING_FIELDS) if (revision.reasoning[key]) field(item, label, revision.reasoning[key]);
          if (revision.reasoning.decision) field(item, "\u63A8\u8FDB\u51B3\u5B9A", RESEARCH_DECISIONS[revision.reasoning.decision]);
        }
      }
      const controls = detail.createDiv({ cls: "rw-history-tools" });
      controls.createEl("button", { cls: "rw-button", text: "\u539F\u6587 / \u4FEE\u6539" }).onclick = () => actions.openRecord?.(record);
      controls.createEl("button", { cls: "rw-button", text: "\u8865\u5145\u63A8\u7406" }).onclick = () => actions.supplementRecord?.(record);
      const next = controls.createEl("button", { cls: "rw-button rw-primary", text: "\u4ECE\u8FD9\u91CC\u7EE7\u7EED" });
      next.disabled = !node.eligibleParent;
      next.onclick = () => actions.continueRecord?.(record);
      if (!node.eligibleParent) detail.createEl("p", { cls: "rw-muted", text: "\u8BF7\u5148\u8865\u5145\u63A8\u7406\uFF0C\u4E3A\u65E7\u8BB0\u5F55\u5EFA\u7ACB\u7A33\u5B9A\u6807\u8BC6\u3002" });
      for (const path of record.problemPaths ?? []) {
        const problem = snapshot.problems.find((problem2) => problem2.path === path);
        const row = detail.createDiv({ cls: "rw-history-tools" });
        row.createEl("button", { cls: "rw-link-button", text: problem?.title ?? path }).onclick = () => actions.openTask?.(path);
        row.createEl("button", { cls: "rw-link-button", text: "\u9A8C\u8BC1\u8BA1\u5212" }).onclick = () => actions.editValidationPlan?.(path);
      }
    };
    graph = renderResearchGraph(graphArea, model, page.nodes, selected.key, state.zoom ?? 1, state.mode ?? "graph", (key) => {
      const node = byKey.get(key);
      if (node) show(node);
    });
    show(selected);
    restoreFocus();
  };
  draw();
  return () => {
    graph?.dispose();
  };
}

// src/model/writing-types.ts
var WRITING_SECTIONS = ["introduction", "method", "experiments"];
var WRITING_STAGES = ["framing", "introduction", "method", "experiments", "revision", "final"];
var WRITING_GUIDES = {
  introduction: "\u80CC\u666F \u2192 \u7F3A\u53E3 \u2192 \u95EE\u9898 \u2192 insight \u2192 \u8D21\u732E\u8FB9\u754C",
  method: "\u5047\u8BBE \u2192 \u8BBE\u8BA1 \u2192 \u673A\u5236 \u2192 \u5B9E\u73B0 \u2192 \u9002\u7528\u8303\u56F4",
  experiments: "\u547D\u9898 \u2192 \u8BBE\u7F6E\u4E0E\u5BF9\u7167 \u2192 \u6307\u6807 \u2192 \u7ED3\u679C \u2192 \u89E3\u91CA\u4E0E\u5C40\u9650"
};

// src/ui/panels/writing-panel.ts
function renderWritingPanel(container, context, actions) {
  const panel = container.createDiv({ cls: "rw-panel rw-writing-panel" });
  const head = panel.createDiv({ cls: "rw-section-head" });
  head.createEl("h2", { text: context.projectTitle + " \xB7 Writing" });
  const controls = head.createDiv({ cls: "rw-section-actions" });
  const btn = (parent, text, action, primary = false) => {
    const b = parent.createEl("button", { cls: "rw-button" + (primary ? " rw-primary" : ""), text });
    b.onclick = action;
    return b;
  };
  if (!context.configured) {
    panel.createEl("p", { text: "\u5148\u914D\u7F6E\u5199\u4F5C\u76EE\u5F55\uFF0C\u9009\u62E9\u5DF2\u6709\u7A3F\u4EF6\u6587\u4EF6\u5939\u3002" });
    btn(panel, "\u8BBE\u7F6E\u5199\u4F5C\u76EE\u5F55", actions.openWritingSettings);
    return;
  }
  btn(controls, "\u65B0\u5EFA\u7A3F\u4EF6", actions.createWriting);
  btn(controls, "\u5173\u8054\u5DF2\u6709\u7A3F\u4EF6", actions.associateWriting);
  if (!context.drafts.length) {
    panel.createEl("p", { cls: "rw-muted", text: "\u5F53\u524D\u9879\u76EE\u8FD8\u6CA1\u6709\u7A3F\u4EF6\u3002\u4ECE\u4E00\u6761\u5019\u9009\u4E3B\u5F20\u6216\u4E00\u4E2A\u6BB5\u843D\u5F00\u59CB\u3002" });
    return;
  }
  const select = panel.createEl("select", { cls: "rw-modal-control", attr: { "aria-label": "\u5F53\u524D\u7A3F\u4EF6" } });
  context.drafts.forEach((d) => select.createEl("option", { text: d.title, value: d.path }));
  const draft = context.drafts.find((d) => d.path === context.selectedPath) ?? context.drafts[0];
  select.value = draft.path;
  select.onchange = () => actions.selectWriting(select.value);
  if (context.selectedPath && context.selectedPath !== draft.path) panel.createEl("p", { cls: "rw-muted", text: "\u5148\u524D\u7A3F\u4EF6\u5DF2\u4E0D\u53EF\u7528\uFF0C\u663E\u793A\u5F53\u524D\u9879\u76EE\u7684\u5176\u4ED6\u7A3F\u4EF6\u3002" });
  panel.createEl("h3", { text: draft.title, attr: { "data-writing-title": "" } });
  const summary = panel.createDiv({ cls: "rw-writing-summary" });
  summary.createEl("small", { cls: "rw-muted", text: "\u5019\u9009\u4E3B\u5F20" + (draft.stage ? " \xB7 " + draft.stage : "") });
  summary.createEl("p", { text: draft.centralClaim || "\u5C1A\u672A\u660E\u786E\uFF1A\u8FD9\u7BC7\u7A3F\u4EF6\u51C6\u5907\u8BBA\u8BC1\u4EC0\u4E48\uFF1F" });
  if (draft.audience) summary.createEl("p", { cls: "rw-muted", text: "\u8BFB\u8005\uFF1A" + draft.audience });
  if (context.projectClaim) summary.createEl("p", { cls: "rw-muted", text: "\u9879\u76EE\u4E3B\u5F20\uFF08\u53C2\u8003\uFF09\uFF1A" + context.projectClaim });
  btn(summary, "\u7F16\u8F91\u4E3B\u5F20", () => actions.editWritingSummary(draft.path));
  btn(summary, "\u6253\u5F00\u6B63\u6587", () => actions.openWritingRegion(draft.path, draft.initialized ? "manuscript" : void 0));
  draft.diagnostics.forEach((text) => panel.createEl("p", { cls: "rw-form-error", text, attr: { role: "status" } }));
  if (!draft.initialized) {
    panel.createEl("p", { text: "\u5DF2\u6709\u6B63\u6587\u4FDD\u7559\u539F\u6837\u3002\u542F\u7528\u540E\u6DFB\u52A0\u8BBA\u8BC1\u4E3B\u7EBF\u3001\u7AE0\u8282\u7EC3\u4E60\u548C\u7D20\u6750\u5165\u53E3\u3002" });
    btn(panel, "\u542F\u7528\u5199\u4F5C\u7EC3\u4E60", () => actions.initializeWriting(draft.path), true);
    return;
  }
  if (draft.legacyMaterials?.length) {
    const legacy = panel.createDiv({ cls: "rw-writing-materials" });
    legacy.createEl("h3", { text: "\u539F\u6709\u7D20\u6750\u5173\u8054" });
    draft.legacyMaterials.forEach((source2) => btn(legacy, source2, () => actions.openWritingMaterial(draft.path, source2)));
    btn(legacy, "\u5BFC\u5165\u65E7\u7D20\u6750", () => actions.importWritingMaterials(draft.path));
  }
  const argument = panel.createDiv({ cls: "rw-writing-argument" });
  argument.createEl("h3", { text: "\u8BBA\u8BC1\u4E3B\u7EBF" });
  argument.createEl("p", { text: draft.argument.supportingClaims || "\u652F\u6491\u4E3B\u5F20\u5F85\u6574\u7406\u3002" });
  argument.createEl("small", { cls: "rw-muted", text: "\u8BC1\u636E\u7F3A\u53E3" });
  argument.createEl("p", { text: draft.argument.evidenceGaps || "\u54EA\u4E9B\u8BC1\u636E\u4ECD\u4E0D\u8DB3\uFF0C\u54EA\u4E9B\u89E3\u91CA\u9700\u8981\u6392\u9664\uFF1F" });
  btn(argument, "\u7F16\u8F91\u8BBA\u8BC1", () => actions.editWritingArgument(draft.path));
  const cards = panel.createDiv({ cls: "rw-writing-practices" });
  for (const section of WRITING_SECTIONS) {
    const practice = draft.practice[section], card = cards.createDiv({ cls: "rw-writing-practice" });
    card.createEl("h3", { text: section[0].toUpperCase() + section.slice(1) });
    card.createEl("p", { cls: "rw-muted", text: WRITING_GUIDES[section] });
    card.createEl("strong", { text: practice.nextRevision || practice.currentExercise || "\u4ECE\u4E00\u6BB5\u8BBA\u8BC1\u5F00\u59CB" });
    if (practice.attempt) card.createEl("p", { cls: "rw-writing-excerpt", text: practice.attempt });
    if (practice.evidenceGap) card.createEl("p", { cls: "rw-writing-gap", text: "\u8BC1\u636E / \u7F3A\u53E3\uFF1A" + practice.evidenceGap });
    if (practice.feedback) card.createEl("p", { text: "\u53CD\u9988\uFF1A" + practice.feedback });
    btn(card, "\u7EE7\u7EED\u7EC3\u4E60", () => actions.openWritingRegion(draft.path, section), true);
  }
  const materials = panel.createDiv({ cls: "rw-writing-materials" });
  const mh = materials.createDiv({ cls: "rw-section-head" });
  mh.createEl("h3", { text: "\u7D20\u6750 \xB7 " + draft.materials.length + " \u6761 \xB7 \u672A\u5F52\u4F4D " + draft.materials.filter((m) => m.section === "general").length });
  btn(mh, "\u6DFB\u52A0\u7D20\u6750", () => actions.addWritingMaterial(draft.path));
  if (!draft.materials.length) materials.createEl("p", { cls: "rw-muted", text: "\u94FE\u63A5\u5230\u5177\u4F53\u7814\u7A76\u8BB0\u5F55\u3001\u8BBA\u6587\u6BB5\u843D\u6216\u5B9E\u9A8C\u7ED3\u679C\uFF0C\u5E76\u8BF4\u660E\u5B83\u652F\u6301\u6216\u8D28\u7591\u4EC0\u4E48\u3002" });
  for (const material of draft.materials) {
    const row = materials.createDiv({ cls: "rw-writing-material" });
    row.createEl("small", { cls: "rw-muted", text: material.section === "general" ? "\u672A\u5F52\u4F4D" : material.section });
    btn(row, material.source, () => actions.openWritingMaterial(draft.path, material.source));
    row.createEl("p", { text: material.purpose || "\u7528\u9014\u5F85\u8865\u5145" });
    const actionsEl = row.createDiv({ cls: "rw-section-actions" });
    btn(actionsEl, "\u7F16\u8F91\u5173\u8054", () => actions.addWritingMaterial(draft.path, material));
    btn(actionsEl, "\u79FB\u9664\u5173\u8054", () => actions.removeWritingMaterial(draft.path, material.id));
  }
  const help = panel.createEl("details");
  help.createEl("summary", { text: "\u600E\u6837\u7EC3\u4E60\u95ED\u73AF" });
  help.createEl("p", { text: "\u89C2\u5BDF \u2192 \u5019\u9009\u4E3B\u5F20 \u2192 \u673A\u5236 \u2192 \u533A\u5206\u4E0D\u540C\u89E3\u91CA\u7684\u5B9E\u9A8C \u2192 \u6709\u8FB9\u754C\u7684\u7ED3\u8BBA \u2192 \u4FEE\u6539\u6BB5\u843D\u3002\u7EC3\u4E60\u533A\u4FDD\u7559\u63D0\u7EB2\u3001\u6BB5\u843D\u5C1D\u8BD5\u3001\u8BC1\u636E\u7F3A\u53E3\u3001\u53CD\u9988\u548C\u4E0B\u4E00\u7248\uFF1B\u7A33\u5B9A\u6BB5\u843D\u518D\u6574\u7406\u8FDB\u6B63\u6587\u3002" });
}

// src/ui/components/workbench-shell.ts
function renderWorkbench(container, context, actions) {
  const active = container.ownerDocument.activeElement;
  const search = active && container.contains(active) && active.matches("input.rw-search") ? active : null;
  if (search?.dataset.composing === "true") {
    const existing = container.querySelector(".research-workbench");
    if (existing) return existing;
  }
  const selection = search ? { start: search.selectionStart, end: search.selectionEnd, direction: search.selectionDirection } : null;
  const scrollTop = container.scrollTop;
  const result = renderWorkbenchContents(container, context, actions);
  container.scrollTop = scrollTop;
  if (selection) {
    const replacement = container.querySelector("input.rw-search");
    if (replacement) {
      replacement.focus({ preventScroll: true });
      if (selection.start !== null && selection.end !== null) replacement.setSelectionRange(selection.start, selection.end, selection.direction ?? void 0);
    }
  }
  return result;
}
function renderWorkbenchContents(container, context, actions) {
  var _a;
  container.empty();
  const root = container.createDiv({ cls: `research-workbench rw-shell rw-density-${context.state.density}` });
  root.dataset.panel = context.state.panel;
  renderMainHeader(root, context, actions);
  const layout = root.createDiv({ cls: `rw-layout ${context.state.panel === "workspace" && context.snapshot ? "" : "rw-layout-two-column"}` });
  const sidebar = renderProjectSidebar(layout, context.projects, context.state, actions, getInboxCounts(context.inbox ?? []).pending);
  const closeSidebar = sidebar.createEl("button", { cls: "rw-column-close", text: "\u6536\u8D77\u5BFC\u822A", type: "button" });
  closeSidebar.dataset.columnClose = "left";
  sidebar.prepend(closeSidebar);
  const leftGrip = layout.createEl("button", { cls: "rw-column-separator", type: "button" });
  leftGrip.dataset.columnResize = "left";
  const main = layout.createDiv({ cls: "rw-main-column" });
  const snapshot = context.snapshot;
  if (context.state.panel === "inbox") {
    if (context.inputConfigured === false) main.createEl("p", { cls: "rw-muted", text: "\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u914D\u7F6E\u5E76\u521B\u5EFA\u8D44\u6599\u9ED8\u8BA4\u76EE\u5F55\u6216\u5404\u7C7B\u578B\u7684\u4FDD\u5B58\u76EE\u5F55\u3002" });
    renderInboxPanel(main, { entries: context.inbox ?? [], filters: { view: context.state.inboxView, kind: context.state.inboxKind, query: context.state.query, association: context.state.inboxAssociation, problemPaths: context.inboxProblemPaths }, files: context.files ?? [] }, actions);
    return root;
  }
  if (!snapshot) {
    const empty = main.createDiv({ cls: "rw-empty-state" });
    empty.createEl("h2", { text: "\u5C1A\u672A\u9009\u62E9\u9879\u76EE" });
    empty.createEl("p", { cls: "rw-muted", text: "\u53EF\u4EE5\u5148\u5728\u6536\u4EF6\u7BB1\u8BB0\u5F55\u8D44\u6599\uFF0C\u518D\u521B\u5EFA\u6216\u9009\u62E9\u9879\u76EE\u3002" });
    empty.createEl("button", { cls: "rw-button rw-primary", text: "\u6253\u5F00\u6536\u4EF6\u7BB1" }).onclick = () => actions.selectPanel("inbox");
    empty.createEl("button", { cls: "rw-button", text: "\u65B0\u5EFA\u9879\u76EE" }).onclick = actions.createProject;
    return root;
  }
  if (context.state.panel === "writing" && context.writingContext && actions.writingActions) {
    renderWritingPanel(main, context.writingContext, actions.writingActions);
    return root;
  }
  if (context.state.panel === "goals") {
    renderGoalsPanel(main, snapshot, actions.editGoals, (field, anchor) => actions.editProperty(snapshot.project.path, "project", field, anchor));
    return root;
  }
  if (context.state.panel === "history") {
    (_a = context.state).history ?? (_a.history = {});
    const dispose = renderResearchHistoryPanel(main, snapshot, context.state.history, actions);
    context.registerPanelCleanup?.(dispose);
    return root;
  }
  if (context.state.panel === "records") {
    renderRecordsPanel(main, snapshot, actions.openRecord, () => actions.recordProgress());
    return root;
  }
  if (context.state.panel === "project-note") {
    renderProjectNotePanel(main, snapshot, () => actions.openTask(snapshot.project.path));
    return root;
  }
  const header = main.createDiv({ cls: "rw-project-header" });
  header.createDiv({ cls: "rw-project-kicker", text: "\u7814\u7A76\u9879\u76EE" });
  const titleLine = header.createDiv({ cls: "rw-project-title-line" });
  const mark = titleLine.createSpan({ cls: "rw-project-mark" });
  renderIcon(mark, "network");
  titleLine.createEl("h1", { text: snapshot.project.title });
  renderPropertyButton(titleLine, { path: snapshot.project.path, field: "status", label: "\u9879\u76EE\u72B6\u6001", value: snapshot.project.status ?? "", onEdit: (anchor) => actions.editProperty(snapshot.project.path, "project", "status", anchor) });
  header.createEl("p", { cls: "rw-project-goal", text: snapshot.project.goal ?? "\u76EE\u6807\u5F85\u8865\u5145" });
  const goals = header.createDiv({ cls: "rw-project-goal-properties" });
  for (const [field, label, value] of [["current_gate", "\u5F53\u524D\u95E8\u69DB", snapshot.project.currentGate], ["next_milestone", "\u4E0B\u4E00\u91CC\u7A0B\u7891", snapshot.project.nextMilestone]]) {
    const row = goals.createDiv({ cls: "rw-project-goal-property" });
    row.createEl("small", { cls: "rw-muted", text: label });
    renderPropertyButton(row, { path: snapshot.project.path, field, label, value: value ?? "", onEdit: (anchor) => actions.editProperty(snapshot.project.path, "project", field, anchor) });
  }
  const problemArea = main.createDiv({ cls: "rw-problem-area" });
  const sectionHead = problemArea.createDiv({ cls: "rw-section-head" });
  sectionHead.createEl("h2", { text: "\u7814\u7A76\u95EE\u9898" });
  const headActions = sectionHead.createDiv({ cls: "rw-section-actions" });
  headActions.createEl("button", { cls: "rw-button rw-primary", text: "\uFF0B \u65B0\u5EFA\u95EE\u9898" }).onclick = actions.createProblem;
  const tabs = problemArea.createDiv({ cls: "rw-filter-tabs" });
  for (const [key, label] of [["all", `\u5168\u90E8\u95EE\u9898 ${snapshot.problems.length}`], ["focus", `\u672C\u9636\u6BB5\u5173\u6CE8 ${snapshot.focusProblemPaths.length}`]]) {
    const button = tabs.createEl("button", { cls: `rw-filter-tab ${context.state.problemFilter === key ? "is-active" : ""}`, text: label });
    button.onclick = () => actions.setProblemFilter(key);
  }
  const filter = problemArea.createEl("button", { cls: "rw-button rw-filter-button", text: "\u2637 \u7B5B\u9009" });
  filter.onclick = () => {
    const panel = problemArea.querySelector(".rw-filter-panel");
    if (panel) {
      panel.remove();
      return;
    }
    const controls = problemArea.createDiv({ cls: "rw-filter-panel" });
    const createSelect = (label, values, selected) => {
      const group = controls.createEl("label", { text: label });
      const select = group.createEl("select", { attr: { "aria-label": label } });
      select.multiple = true;
      for (const value of [.../* @__PURE__ */ new Set([...values, ...selected])]) {
        const option = select.createEl("option", { value, text: value });
        option.selected = selected.includes(value);
      }
      return select;
    };
    const status = createSelect("\u95EE\u9898\u72B6\u6001\u7B5B\u9009", ["inbox", "proposed", "active", "exploring", "in-progress", "blocked", "completed", "archived", ...snapshot.problems.flatMap((problem) => problem.status ? [problem.status] : [])], context.state.status);
    const stage = createSelect("\u7814\u7A76\u9636\u6BB5\u7B5B\u9009", ["inbox", "analysis", "evaluation", "decision", "completed", ...snapshot.problems.flatMap((problem) => problem.stage ? [problem.stage] : [])], context.state.stage);
    const role = createSelect("\u8D44\u6E90\u89D2\u8272\u7B5B\u9009", ["mainline", "probe", "parked"], context.state.researchRole);
    const archived = controls.createEl("label");
    const archivedInput = archived.createEl("input", { type: "checkbox" });
    archivedInput.checked = context.state.includeArchived;
    archived.appendText(" \u663E\u793A\u5DF2\u5F52\u6863");
    const fullText = controls.createEl("label");
    const fullTextInput = fullText.createEl("input", { type: "checkbox" });
    fullTextInput.checked = context.state.fullText;
    fullText.appendText(" \u641C\u7D22\u6B63\u6587");
    controls.createEl("button", { cls: "rw-button rw-primary", text: "\u5E94\u7528\u7B5B\u9009" }).onclick = () => {
      const values = (select) => Array.from(select.selectedOptions).map((option) => option.value);
      actions.setFilters({ status: values(status), stage: values(stage), researchRole: values(role), __includeArchived: archivedInput.checked ? ["true"] : [], __fullText: fullTextInput.checked ? ["true"] : [] });
    };
  };
  const filtered = filterWorkbenchItems(snapshot, context.state.query, { fullText: context.state.fullText, includeArchived: context.state.includeArchived, status: context.state.status, stage: context.state.stage, researchRole: context.state.researchRole, sources: context.state.sources });
  if (!filtered.problems.length) renderEmptyState(problemArea, context.state.query ? "search" : "problem", actions);
  else renderProblemTable(problemArea, { ...snapshot, problems: filtered.problems, tasks: filtered.tasks, pendingInputs: filtered.pendingInputs }, context.state, actions);
  const rightGrip = layout.createEl("button", { cls: "rw-column-separator", type: "button" });
  rightGrip.dataset.columnResize = "right";
  const rail = layout.createDiv({ cls: "rw-right-rail" });
  const closeRail = rail.createEl("button", { cls: "rw-column-close", text: "\u6536\u8D77\u6982\u89C8", type: "button" });
  closeRail.dataset.columnClose = "right";
  renderFocusPanel(rail, snapshot, actions);
  renderTimeline(rail, context.events, actions);
  renderPendingInbox(rail, snapshot.pendingInputs, actions);
  return root;
}

// src/ui/modals/project-wizard.ts
var import_obsidian = require("obsidian");

// src/ui/modals/form-fields.ts
function getModalFieldAttributes(options) {
  return { controlClass: options.control === "textarea" ? "rw-modal-textarea" : "rw-modal-control", required: options.required === true, type: options.control === "input" ? "text" : void 0, label: getModalFieldCopy(options.key).label };
}
var FIELD_COPY = {
  progressTitle: { label: "\u8FDB\u5C55\u6807\u9898\uFF08\u53EF\u9009\uFF09", description: "\u7B80\u77ED\u6982\u62EC\u8FD9\u6B21\u8BB0\u5F55\uFF1B\u7559\u7A7A\u4F7F\u7528\u65F6\u95F4\u548C\u6B63\u6587\u9884\u89C8\u3002" },
  progressBody: { label: "\u8FDB\u5C55\u6B63\u6587", description: "\u8BB0\u5F55\u5B8C\u6210\u7684\u5DE5\u4F5C\u3001\u7ED3\u679C\u3001\u60F3\u6CD5\u6216\u4E0B\u4E00\u6B65\uFF0C\u652F\u6301 Markdown\u3002" },
  progressProject: { label: "\u5173\u8054\u9879\u76EE\uFF08\u53EF\u9009\uFF09", description: "\u81EA\u52A8\u5E26\u5165\u5F53\u524D\u9879\u76EE\uFF0C\u4E5F\u53EF\u4EE5\u8C03\u6574\u6216\u6E05\u7A7A\u3002" },
  progressProblem: { label: "\u5173\u8054\u95EE\u9898\uFF08\u53EF\u9009\uFF09", description: "\u540C\u4E00\u5929\u540C\u4E00\u95EE\u9898\u7684\u8BB0\u5F55\u4F1A\u5F52\u5230\u540C\u4E00\u4E2A\u65E5\u8BB0\u5C0F\u8282\u3002" },
  captureTitle: { label: "\u8D44\u6599\u6807\u9898", description: "\u5199\u4E00\u4E2A\u4FBF\u4E8E\u7A0D\u540E\u627E\u5230\u7684\u6807\u9898\uFF1B\u53EF\u4EE5\u5148\u8BB0\u5F55\uFF0C\u518D\u6574\u7406\u5173\u8054\u3002" },
  captureKind: { label: "\u8D44\u6599\u7C7B\u578B", description: "\u9009\u62E9\u8BBA\u6587\u3001\u60F3\u6CD5\u6216\u666E\u901A\u7B14\u8BB0\u3002" },
  captureDirectory: { label: "\u4FDD\u5B58\u76EE\u5F55", description: "\u76F8\u5BF9 Vault \u6839\u76EE\u5F55\uFF1B\u53EF\u9009\u62E9\u8BE5\u8D44\u6599\u7C7B\u578B\u5DF2\u914D\u7F6E\u7684\u76EE\u5F55\u3002" },
  captureContent: { label: "\u5185\u5BB9\u6216\u7B80\u8FF0", description: "\u53EF\u9009\uFF1A\u5199\u4E0B\u8981\u70B9\u3001\u60F3\u6CD5\u6216\u9700\u8981\u7EE7\u7EED\u9605\u8BFB\u7684\u5185\u5BB9\u3002" },
  problemStatus: { label: "\u95EE\u9898\u72B6\u6001", description: "\u8BF4\u660E\u8FD9\u4E2A\u7814\u7A76\u95EE\u9898\u5F53\u524D\u5904\u4E8E\u4EC0\u4E48\u751F\u547D\u5468\u671F\u72B6\u6001\uFF1B\u4E0E\u7814\u7A76\u9636\u6BB5\u5206\u522B\u4FDD\u5B58\u3002", example: "\u793A\u4F8B\uFF1Aexploring\u3001active\u3001completed" },
  problemStage: { label: "\u7814\u7A76\u9636\u6BB5", description: "\u8BF4\u660E\u95EE\u9898\u5F53\u524D\u4F4D\u4E8E\u7814\u7A76\u6D41\u7A0B\u7684\u54EA\u4E2A\u9636\u6BB5\u3002", example: "\u793A\u4F8B\uFF1Ainbox\u3001analysis\u3001evaluation" },
  researchRole: { label: "\u8D44\u6E90\u89D2\u8272", description: "\u8BF4\u660E\u5B83\u5728\u7814\u7A76\u4E2D\u7684\u4F5C\u7528\uFF1A\u4E3B\u7EBF\u3001\u63A2\u7D22\u652F\u7EBF\u6216\u6682\u5B58\u3002", example: "\u793A\u4F8B\uFF1Amainline\u3001probe\u3001parked" },
  taskStatus: { label: "\u4EFB\u52A1\u72B6\u6001", description: "\u8BF4\u660E\u4EFB\u52A1\u662F\u5426\u4ECD\u5F85\u5904\u7406\u3002", example: "\u793A\u4F8B\uFF1Aopen\u3001done\u3001blocked" },
  taskPriority: { label: "\u4F18\u5148\u7EA7", description: "\u8BF4\u660E\u4EFB\u52A1\u7684\u7D27\u6025\u7A0B\u5EA6\uFF0C\u4FBF\u4E8E\u5B89\u6392\u4E0B\u4E00\u6B65\u3002", example: "\u793A\u4F8B\uFF1Ahigh\u3001medium\u3001low" },
  taskDue: { label: "\u622A\u6B62\u65E5\u671F", description: "\u586B\u5199\u4EFB\u52A1\u9884\u8BA1\u5B8C\u6210\u65E5\u671F\uFF1B\u53EF\u7559\u7A7A\u3002", example: "\u793A\u4F8B\uFF1A2026-12-01" },
  currentGate: { label: "\u5F53\u524D\u95E8\u69DB", description: "\u586B\u5199\u5224\u65AD\u9879\u76EE\u80FD\u5426\u8FDB\u5165\u4E0B\u4E00\u9636\u6BB5\u5FC5\u987B\u6EE1\u8DB3\u7684\u6761\u4EF6\u3002" },
  nextMilestone: { label: "\u4E0B\u4E00\u91CC\u7A0B\u7891", description: "\u586B\u5199\u9879\u76EE\u4E0B\u4E00\u6B65\u8981\u5B8C\u6210\u7684\u5177\u4F53\u7ED3\u679C\u3002" },
  projectName: { label: "\u9879\u76EE\u540D\u79F0", description: "\u7ED9\u7814\u7A76\u9879\u76EE\u4E00\u4E2A\u7B80\u77ED\u3001\u53EF\u8BC6\u522B\u7684\u540D\u79F0\u3002", example: "\u793A\u4F8B\uFF1A\u6027\u80FD\u8BC4\u4F30\u9879\u76EE" },
  projectGoal: { label: "\u9879\u76EE\u603B\u4F53\u76EE\u6807", description: "\u8BF4\u660E\u9879\u76EE\u6700\u7EC8\u8981\u56DE\u7B54\u6216\u4EA4\u4ED8\u4EC0\u4E48\u3002" },
  firstProblem: { label: "\u9996\u4E2A\u7814\u7A76\u95EE\u9898", description: "\u586B\u5199\u9879\u76EE\u5F00\u59CB\u65F6\u6700\u9700\u8981\u5148\u89E3\u51B3\u7684\u95EE\u9898\u3002" },
  problemTitle: { label: "\u95EE\u9898\u6807\u9898", description: "\u7528\u4E00\u53E5\u77ED\u6807\u9898\u6982\u62EC\u7814\u7A76\u95EE\u9898\u3002" },
  problemQuestion: { label: "\u8981\u56DE\u7B54\u7684\u7814\u7A76\u95EE\u9898", description: "\u5199\u51FA\u8FD9\u4E2A\u95EE\u9898\u5E0C\u671B\u901A\u8FC7\u7814\u7A76\u56DE\u7B54\u7684\u5177\u4F53\u5185\u5BB9\u3002" },
  taskTitle: { label: "\u4EFB\u52A1\u6807\u9898", description: "\u7528\u4E00\u53E5\u8BDD\u63CF\u8FF0\u8981\u5B8C\u6210\u7684\u52A8\u4F5C\u6216\u7ED3\u679C\u3002" },
  pendingText: { label: "\u5F85\u8BA8\u8BBA\u5185\u5BB9", description: "\u5199\u4E0B\u9700\u8981\u540E\u7EED\u8BA8\u8BBA\u3001\u5224\u65AD\u6216\u5904\u7406\u7684\u5185\u5BB9\u3002" },
  pendingSource: { label: "\u6765\u6E90", description: "\u53EF\u9009\uFF1A\u586B\u5199\u6765\u6E90 URL\u3001\u7B14\u8BB0\u8DEF\u5F84\u6216\u53C2\u8003\u6750\u6599\u3002" },
  associateProblem: { label: "\u9009\u62E9\u7814\u7A76\u95EE\u9898", description: "\u9009\u62E9\u8981\u52A0\u5165\u5F53\u524D\u9879\u76EE\u7684\u95EE\u9898\u3002" }
};
var fieldId = 0;
function getModalFieldCopy(key) {
  return FIELD_COPY[key];
}
function createModalField(container, options) {
  const copy = getModalFieldCopy(options.key);
  const field = container.createDiv({ cls: "rw-form-field" });
  const id = `rw-field-${++fieldId}`;
  const label = field.createEl("label", { cls: "rw-form-label", text: copy.label });
  label.htmlFor = id;
  if (options.required) label.createSpan({ cls: "rw-form-required", text: "\u5FC5\u586B" });
  field.createEl("small", { cls: "rw-form-description", text: copy.description });
  if (copy.example) field.createEl("small", { cls: "rw-form-example", text: copy.example });
  const attributes = getModalFieldAttributes(options);
  const input = field.createEl(options.control, {
    cls: attributes.controlClass,
    type: options.control === "input" ? options.type ?? "text" : void 0,
    value: options.value,
    placeholder: options.placeholder
  });
  input.id = id;
  input.setAttribute("aria-label", copy.label);
  if (options.required) input.required = true;
  return { field, input };
}

// src/ui/modals/project-wizard.ts
var ProjectWizard = class extends import_obsidian.Modal {
  constructor(app, submit) {
    super(app);
    this.submit = submit;
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.titleEl.setText("\u65B0\u5EFA\u7814\u7A76\u9879\u76EE");
    const form = this.contentEl.createDiv();
    const name = createModalField(form, { key: "projectName", control: "input", required: true }).input;
    const goal = createModalField(form, { key: "projectGoal", control: "textarea", required: true }).input;
    const problem = createModalField(form, { key: "firstProblem", control: "input", required: true }).input;
    const actions = form.createDiv({ cls: "modal-button-container" });
    const cancel = actions.createEl("button", { text: "\u53D6\u6D88" });
    const create = actions.createEl("button", { text: "\u521B\u5EFA\u9879\u76EE", cls: "mod-cta" });
    const run = async () => {
      const result = { name: name.value.trim(), goal: goal.value.trim(), firstProblem: problem.value.trim() };
      if (!result.name || !result.goal || !result.firstProblem) {
        new import_obsidian.Notice("\u9879\u76EE\u540D\u79F0\u3001\u603B\u4F53\u76EE\u6807\u548C\u9996\u4E2A\u7814\u7A76\u95EE\u9898\u90FD\u9700\u8981\u586B\u5199\u3002");
        return;
      }
      await this.submit(result);
      this.close();
    };
    cancel.onclick = () => this.close();
    create.onclick = () => void run();
    [name, goal, problem].forEach((el) => el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && el !== goal) void run();
    }));
    name.focus();
  }
};

// src/ui/modals/task-modal.ts
var import_obsidian2 = require("obsidian");
var TaskModal = class extends import_obsidian2.Modal {
  constructor(app, submit) {
    super(app);
    this.submit = submit;
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.titleEl.setText("\u65B0\u5EFA\u4EFB\u52A1");
    const input = createModalField(this.contentEl, { key: "taskTitle", control: "input", required: true }).input;
    const b = this.contentEl.createEl("button", { text: "\u521B\u5EFA\u4EFB\u52A1", cls: "mod-cta rw-modal-button" });
    const run = async () => {
      const v = input.value.trim();
      if (!v) {
        new import_obsidian2.Notice("\u4EFB\u52A1\u6807\u9898\u9700\u8981\u586B\u5199\u3002");
        return;
      }
      await this.submit(v);
      this.close();
    };
    b.onclick = () => void run();
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") void run();
    });
    input.focus();
  }
};

// src/ui/modals/problem-modal.ts
var import_obsidian3 = require("obsidian");
var ProblemModal = class extends import_obsidian3.Modal {
  constructor(app, submit) {
    super(app);
    this.submit = submit;
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.titleEl.setText("New research problem");
    const title = createModalField(this.contentEl, { key: "problemTitle", control: "input", required: true }).input;
    const question = createModalField(this.contentEl, { key: "problemQuestion", control: "textarea", required: true }).input;
    const button = this.contentEl.createEl("button", { text: "Create problem", cls: "mod-cta rw-modal-button" });
    const run = async () => {
      const result = { title: title.value.trim(), question: question.value.trim() };
      if (!result.title || !result.question) {
        new import_obsidian3.Notice("Title and question are required.");
        return;
      }
      await this.submit(result);
      this.close();
    };
    button.onclick = () => void run();
    title.addEventListener("keydown", (e) => {
      if (e.key === "Enter") void run();
    });
    title.focus();
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/template-renderer.ts
var DEFAULT_TEMPLATE_PATHS = { project: "", problem: "", task: "", paper: "", idea: "", note: "" };
function localDate(date = /* @__PURE__ */ new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}
function templateUsesTemplater(raw) {
  return /<%[\s\S]*?%>/.test(raw);
}
function templateBody(raw) {
  const header = raw.match(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/);
  return header ? raw.slice(header[0].length) : raw;
}
function normalizeTemplatePaths(value) {
  const source2 = value && typeof value === "object" ? value : {};
  const result = { ...DEFAULT_TEMPLATE_PATHS };
  for (const key of Object.keys(result)) {
    const candidate = source2[key];
    if (typeof candidate !== "string" || !candidate.trim()) continue;
    try {
      validateTemplatePath(candidate.trim());
      result[key] = candidate.trim();
    } catch {
    }
  }
  return result;
}
function validateTemplatePath(path) {
  const normalized = path.trim();
  if (!normalized || normalized.startsWith("/") || !normalized.endsWith(".md") || normalized.split("/").some((part) => !part || part === ".." || part === "." || part.startsWith(".obsidian"))) {
    throw new Error("\u6A21\u677F\u8DEF\u5F84\u5FC5\u987B\u662F Vault \u5185\u7684\u76F8\u5BF9 Markdown \u8DEF\u5F84\uFF1A" + path);
  }
}
function validateTemplateFrontmatter(raw) {
  const match = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return;
  try {
    const value = parse(match[1]);
    if (value !== null && (typeof value !== "object" || Array.isArray(value))) throw new Error("frontmatter must be a YAML object");
  } catch (error) {
    throw new Error("\u6A21\u677F frontmatter YAML \u65E0\u6548\uFF1A" + String(error));
  }
}
function renderTemplate(raw, variables) {
  const allowed = new Set(Object.keys(variables));
  const known = /{{([A-Za-z][A-Za-z0-9]*)}}/g;
  const remainder = raw.replace(known, "");
  if (remainder.includes("{{") || remainder.includes("}}") || /{{(?![A-Za-z][A-Za-z0-9]*}})/.test(raw)) {
    throw new Error("\u6A21\u677F\u53D8\u91CF\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u4F7F\u7528 {{variable}}\u3002");
  }
  return raw.replace(/{{([A-Za-z][A-Za-z0-9]*)}}/g, (_match, name) => {
    if (!allowed.has(name)) throw new Error("\u6A21\u677F\u5305\u542B\u672A\u77E5\u53D8\u91CF\uFF1A{{" + name + "}}");
    return variables[name] ?? "";
  });
}
async function createConfiguredNote(app, templatePath, directory, filename, variables, fallback) {
  validateTemplatePath(templatePath);
  const templateFile = app.vault.getFileByPath(templatePath);
  if (!templateFile || templateFile.extension !== "md") throw new Error("\u627E\u4E0D\u5230\u6A21\u677F\u6587\u4EF6\uFF1A" + templatePath);
  const raw = await app.vault.read(templateFile);
  if (!templateUsesTemplater(raw)) {
    const content = renderTemplate(raw, variables);
    validateTemplateFrontmatter(content);
    return { path: directory + "/" + filename + ".md", content, usedTemplater: false, captureContentInBody: templateBody(raw).includes("{{content}}") };
  }
  const pluginManager = app.plugins;
  const plugin = pluginManager?.getPlugin?.("templater-obsidian") ?? pluginManager?.plugins?.["templater-obsidian"];
  const runtime = plugin?.templater ?? plugin;
  if (!runtime || typeof runtime.create_new_note_from_template !== "function") throw new Error("\u5F53\u524D\u6A21\u677F\u9700\u8981 Templater\uFF0C\u4F46\u672A\u627E\u5230\u53EF\u7528\u7684 Templater \u8FD0\u884C\u65F6\u3002");
  const expectedPath = directory + "/" + filename + ".md";
  const interactiveProblem = /tp\.user\.research_capture[\s\S]*["']problem["']/.test(raw);
  if (interactiveProblem) {
    if (typeof runtime.write_template_to_file !== "function") throw new Error("\u5F53\u524D Problem \u6A21\u677F\u9700\u8981 Templater \u7684\u5199\u5165\u63A5\u53E3\uFF0C\u4F46\u5F53\u524D\u7248\u672C\u4E0D\u652F\u6301\u3002");
    const created2 = await app.vault.create(expectedPath, "");
    try {
      await runtime.write_template_to_file(templateFile, created2);
      return { path: expectedPath, content: await app.vault.read(created2), usedTemplater: true, interactiveProblem: true };
    } catch (error) {
      if (typeof app.vault.delete === "function") await app.vault.delete(created2);
      throw new Error("Templater \u6267\u884C\u5931\u8D25\uFF1A" + String(error));
    }
  }
  const folder = app.vault.getAbstractFileByPath(directory) ?? directory;
  let created;
  try {
    created = await runtime.create_new_note_from_template(templateFile, folder, filename, false);
  } catch (firstError) {
    if (folder === directory) throw new Error("Templater \u6267\u884C\u5931\u8D25\uFF1A" + String(firstError));
    try {
      created = await runtime.create_new_note_from_template(templateFile, directory, filename, false);
    } catch (secondError) {
      throw new Error("Templater \u6267\u884C\u5931\u8D25\uFF1A" + String(secondError));
    }
  }
  const target = created?.path === expectedPath ? created : app.vault.getAbstractFileByPath(expectedPath);
  if (!target || target.path !== expectedPath) {
    if (created && typeof app.vault.delete === "function") await app.vault.delete(created);
    throw new Error("Templater \u672A\u6309\u9884\u671F\u521B\u5EFA\u76EE\u6807\u6587\u4EF6\uFF0C\u8BF7\u68C0\u67E5\u6A21\u677F\u548C\u76EE\u5F55\u8BBE\u7F6E\u3002");
  }
  return { path: target.path, content: await app.vault.read(target), usedTemplater: true };
}

// src/ui/vault-writes.ts
var PROBLEM_REFERENCE_SECTION = ["## Reference", "", "```dataview", "LIST", 'WHERE contains(problems, this.file.link) AND type != "project"', "SORT file.mtime DESC", "```", ""].join("\n");
function sha256(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
function assertExpectedHash(current, expectedHash) {
  if (sha256(current) !== expectedHash) throw new Error("\u6587\u4EF6\u51B2\u7A81\uFF1A\u5185\u5BB9\u5DF2\u88AB\u5916\u90E8\u4FEE\u6539\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u540E\u91CD\u8BD5\u3002");
}
function validateMarkdownPath(path) {
  if (!path.endsWith(".md") || path.split("/").some((part) => !part || part === ".." || part.startsWith(".obsidian"))) throw new Error("\u53EA\u80FD\u5199\u5165 Vault \u5185\u7684 Markdown \u6587\u4EF6");
}
function createProjectBundleText(input, directories = {}) {
  const safe = input.name.trim().replace(/[\\/:*?"<>|]/g, "-");
  const problem = input.firstProblem.trim();
  const projectDirectory = directories.projectDirectories?.[0] ?? "Projects";
  const problemDirectory = directories.problemDirectories?.[0] ?? "Problems";
  return { projectPath: `${projectDirectory}/${safe}.md`, problemPath: `${problemDirectory}/${problem}.md`, problem: `---
type: problem
tags: [research, problem]
up: "[[${safe}]]"
project: "[[${safe}]]"
status: exploring
stage: inbox
research_role: mainline
---
# ${problem}

## Overview

${problem}

## Next Step

- [ ] Define first experiment

${PROBLEM_REFERENCE_SECTION}`, project: `---
type: project
title: ${JSON.stringify(input.name.trim())}
tags: [project, research]
status: proposed
problems: ["[[${problem}]]"]
focus_problems: ["[[${problem}]]"]
current_gate: ${JSON.stringify(input.goal.trim())}
---
# ${input.name.trim()}

${input.goal.trim()}

## Research Question

[[${problem}]]

## Success Criterion

## Next Milestone

## Tasks
` };
}
function splitFrontmatter(raw) {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/);
  if (!match) return { frontmatter: {}, body: raw };
  const parsed = parse(match[1]);
  return { frontmatter: parsed && typeof parsed === "object" ? parsed : {}, body: raw.slice(match[0].length) };
}
function withFrontmatter(raw, frontmatter, body) {
  return `---
${stringify3(frontmatter).trim()}
---
${body.startsWith("\n") ? body : `
${body}`}`;
}
function applyFrontmatterPatch(raw, patch) {
  const parsed = splitFrontmatter(raw);
  return withFrontmatter(raw, { ...parsed.frontmatter, ...patch }, parsed.body);
}
function basename(path) {
  return path.split("/").pop()?.replace(/\.md$/, "") ?? path;
}
async function prepareNote(app, templatePath, directory, filename, variables, builtIn, patch) {
  if (!templatePath) return { path: directory + "/" + filename + ".md", content: applyFrontmatterPatch(builtIn, patch), createdByTemplater: false };
  const rendered = await createConfiguredNote(app, templatePath, directory, filename, variables, builtIn);
  const content = applyFrontmatterPatch(rendered.content, patch);
  if (rendered.usedTemplater) {
    const file = app.vault.getFileByPath(rendered.path);
    if (!file) throw new Error("Templater \u521B\u5EFA\u7684\u6587\u4EF6\u65E0\u6CD5\u8BFB\u53D6\uFF1A" + rendered.path);
    await app.vault.modify(file, content);
    return { path: rendered.path, content, createdByTemplater: true, interactiveProblem: rendered.interactiveProblem };
  }
  return { path: rendered.path, content, createdByTemplater: false };
}
function fillProblemOverview(raw, question) {
  if (!question.trim() || raw.includes(question.trim())) return raw;
  return raw.replace(/(^##\s+Overview\s*$)/m, "$1\n\n" + question.trim());
}
async function readTFile(app, path) {
  const file = app.vault.getFileByPath(path);
  if (!file) throw new Error(`\u627E\u4E0D\u5230\u6587\u4EF6\uFF1A${path}`);
  return file;
}
async function writeFrontmatterWithExpectedHash(app, path, expectedHash, mutate) {
  validateMarkdownPath(path);
  const file = await readTFile(app, path);
  let before = "";
  const next = await app.vault.process(file, (raw) => {
    assertExpectedHash(raw, expectedHash);
    before = raw;
    const parsed = splitFrontmatter(raw);
    mutate(parsed.frontmatter);
    return withFrontmatter(raw, parsed.frontmatter, parsed.body);
  });
  return { path, changed: next !== before, oldHash: expectedHash, newHash: sha256(next) };
}
async function createProjectBundle(app, input, directories = {}, templatePaths = {}) {
  const text = createProjectBundleText(input, directories);
  validateMarkdownPath(text.projectPath);
  validateMarkdownPath(text.problemPath);
  if (app.vault.getAbstractFileByPath(text.projectPath) || app.vault.getAbstractFileByPath(text.problemPath)) throw new Error("Project or first problem already exists.");
  const projectName = input.name.trim(), problemTitle = input.firstProblem.trim();
  const variables = { title: projectName, name: projectName, goal: input.goal.trim(), question: problemTitle, project: projectName, projectPath: text.projectPath, problem: problemTitle, problemPath: text.problemPath, status: "proposed", stage: "inbox", researchRole: "mainline", date: localDate(), content: "" };
  let problemPrepared;
  let projectPrepared;
  try {
    problemPrepared = await prepareNote(app, templatePaths.problem, directories.problemDirectories?.[0] ?? "Problems", basename(text.problemPath), variables, text.problem, { type: "problem", project: "[[" + basename(text.projectPath) + "]]", up: "[[" + basename(text.projectPath) + "]]", status: "exploring", stage: "inbox", research_role: "mainline" });
    projectPrepared = await prepareNote(app, templatePaths.project, directories.projectDirectories?.[0] ?? "Projects", basename(text.projectPath), variables, text.project, { type: "project", title: projectName, status: "proposed", current_gate: input.goal.trim(), problems: ["[[" + basename(text.problemPath) + "]]"], focus_problems: ["[[" + basename(text.problemPath) + "]]"] });
  } catch (error) {
    for (const prepared of [problemPrepared, projectPrepared]) {
      const file = prepared?.createdByTemplater ? app.vault.getAbstractFileByPath(prepared.path) : null;
      if (file && "extension" in file) await app.fileManager.trashFile(file);
    }
    throw error;
  }
  if (!problemPrepared.createdByTemplater) await app.vault.create(problemPrepared.path, problemPrepared.content);
  try {
    if (!projectPrepared.createdByTemplater) await app.vault.create(projectPrepared.path, projectPrepared.content);
  } catch (error) {
    const created = app.vault.getAbstractFileByPath(problemPrepared.path);
    if (created && "extension" in created) await app.fileManager.trashFile(created);
    throw new Error("Project creation failed and the first problem was rolled back: " + String(error));
  }
  return { projectPath: text.projectPath, problemPath: text.problemPath };
}
async function createProblemForProject(app, projectPath, input, directories = {}, templatePaths = {}, focusFiles) {
  const safe = input.title.trim();
  const problemPath = (directories.problemDirectories?.[0] ?? "Problems") + "/" + safe + ".md";
  validateMarkdownPath(problemPath);
  if (app.vault.getAbstractFileByPath(problemPath)) throw new Error("Problem file already exists.");
  const project = await readTFile(app, projectPath);
  const projectRaw = await app.vault.read(project);
  const projectTitle = project.basename;
  const focusContext = input.focus ? [...focusFiles ?? app.vault.getMarkdownFiles()] : [];
  if (input.focus && !focusContext.some((file) => file.path === problemPath)) focusContext.push({ path: problemPath });
  if (input.focus) updateProblemFocus(splitFrontmatter(projectRaw).frontmatter.focus_problems, problemPath, true, focusContext);
  const builtIn = '---\ntype: problem\ntags: [research, problem]\nproject: "[[' + projectTitle + ']]"\nstatus: ' + input.status + "\nstage: " + input.stage + "\nresearch_role: " + input.researchRole + "\n---\n# " + safe + "\n\n## Overview\n\n" + input.question + "\n\n## Next Step\n\n" + PROBLEM_REFERENCE_SECTION;
  const prepared = await prepareNote(app, templatePaths.problem, directories.problemDirectories?.[0] ?? "Problems", safe, { title: safe, name: safe, question: input.question, project: projectTitle, projectPath, problem: safe, problemPath, status: input.status, stage: input.stage, researchRole: input.researchRole, date: localDate(), goal: "", content: "" }, builtIn, { type: "problem", project: "[[" + projectTitle + "]]", status: input.status, stage: input.stage, research_role: input.researchRole });
  const content = prepared.interactiveProblem ? fillProblemOverview(prepared.content, input.question) : prepared.content;
  const created = prepared.createdByTemplater ? app.vault.getFileByPath(problemPath) : await app.vault.create(problemPath, content);
  if (!created) throw new Error("\u65E0\u6CD5\u53D6\u5F97\u65B0\u5EFA\u7684\u95EE\u9898\u6587\u4EF6\u3002");
  if (prepared.createdByTemplater) await app.vault.modify(created, content);
  try {
    const links2 = (frontmatter) => {
      const current = Array.isArray(frontmatter.problems) ? frontmatter.problems.filter((value) => typeof value === "string") : [];
      const link = "[[" + safe + "]]";
      frontmatter.problems = [.../* @__PURE__ */ new Set([...current, link])];
      if (input.focus) {
        frontmatter.focus_problems = updateProblemFocus(frontmatter.focus_problems, problemPath, true, focusContext);
      }
    };
    await writeFrontmatterWithExpectedHash(app, projectPath, sha256(projectRaw), links2);
  } catch (error) {
    await app.fileManager.trashFile(created);
    throw error;
  }
  return problemPath;
}
async function createTaskEntry(app, input, directory, templatePaths = {}) {
  const title = input.title.trim();
  const path = directory + "/" + title + ".md";
  validateMarkdownPath(path);
  if (app.vault.getAbstractFileByPath(path)) throw new Error("Task file already exists.");
  const builtIn = '---\nstatus: open\ntags: [task]\nprojects: ["[[' + input.project + ']]"]\n---\n# ' + title + "\n";
  const prepared = await prepareNote(app, templatePaths.task, directory, title, { title, name: title, project: input.project, projectPath: input.projectPath ?? "", problem: "", problemPath: "", goal: "", question: "", content: "", kind: "task", source: "", status: "open", stage: "", researchRole: "", date: localDate() }, builtIn, { status: "open", tags: ["task"], projects: ["[[" + input.project + "]]"] });
  if (!prepared.createdByTemplater) await app.vault.create(prepared.path, prepared.content);
  return path;
}
async function updateTask(app, path, input, expectedHash) {
  return writeFrontmatterWithExpectedHash(app, path, expectedHash, (frontmatter) => Object.assign(frontmatter, input));
}
async function archiveEntity(app, path, expectedHash) {
  return writeFrontmatterWithExpectedHash(app, path, expectedHash, (frontmatter) => {
    frontmatter.archived = true;
  });
}
async function linkExistingProblemToProject(app, projectPath, problemPath, options) {
  return writeFrontmatterWithExpectedHash(app, projectPath, options.expectedHash, (frontmatter) => {
    const current = Array.isArray(frontmatter.problems) ? frontmatter.problems.filter((value) => typeof value === "string") : [];
    const link = "[[" + (problemPath.split("/").pop()?.replace(/\.md$/, "") ?? problemPath) + "]]";
    frontmatter.problems = [.../* @__PURE__ */ new Set([...current, link])];
    if (options.focus) {
      frontmatter.focus_problems = updateProblemFocus(frontmatter.focus_problems, problemPath, true, options.focusFiles ?? app.vault.getMarkdownFiles());
    }
  });
}

// src/ui/modals/edit-problem-modal.ts
var import_obsidian4 = require("obsidian");

// src/ui/modals/editable-choice-field.ts
function createEditableChoiceField(container, key, initial, choices) {
  const { field, input } = createModalField(container, { key, control: "select" });
  const select = input;
  const values = [...new Set([...choices, initial].filter(Boolean))];
  select.createEl("option", { value: "", text: "\u672A\u8BBE\u7F6E" });
  values.forEach((value) => select.createEl("option", { value, text: value }));
  let customValue = "__custom__";
  while (values.includes(customValue)) customValue += "_";
  select.createEl("option", { value: customValue, text: "\u81EA\u5B9A\u4E49\u2026" });
  select.value = initial;
  const customField = field.createDiv();
  customField.hidden = true;
  const label = "\u81EA\u5B9A\u4E49" + select.getAttribute("aria-label");
  const customLabel = customField.createEl("label", { cls: "rw-form-label", text: label });
  const custom = customField.createEl("input", { cls: "rw-modal-control", type: "text", attr: { "aria-label": label, id: select.id + "-custom" } });
  customLabel.htmlFor = custom.id;
  select.onchange = () => {
    customField.hidden = select.value !== customValue;
    if (!customField.hidden) custom.focus();
  };
  return {
    controls: [select, custom],
    getValue: () => (select.value === customValue ? custom.value : select.value).trim(),
    focus: () => (select.value === customValue ? custom : select).focus()
  };
}

// src/ui/property-model.ts
var PROPERTY_LABELS = { status: "\u72B6\u6001", stage: "\u7814\u7A76\u9636\u6BB5", research_role: "\u8D44\u6E90\u89D2\u8272", tags: "\u6807\u7B7E", current_gate: "\u5F53\u524D\u95E8\u69DB", next_milestone: "\u4E0B\u4E00\u91CC\u7A0B\u7891" };
var DEFAULT_CHOICES = {
  status: ["inbox", "proposed", "active", "exploring", "in-progress", "blocked", "completed", "archived"],
  stage: ["inbox", "analysis", "evaluation", "decision", "completed"],
  research_role: ["mainline", "probe", "parked"]
};
function getPropertySuggestions(files, entity, field) {
  const values = parseNotes(files).filter((note) => note.frontmatter.type === entity).flatMap((note) => stringLinks(note.frontmatter[field]));
  return [.../* @__PURE__ */ new Set([...DEFAULT_CHOICES[field] ?? [], ...values])].sort((a, b) => a.localeCompare(b));
}
function saveInlineProperty(app, path, expectedHash, field, value) {
  if (!Object.prototype.hasOwnProperty.call(PROPERTY_LABELS, field)) return Promise.reject(new Error("\u4E0D\u652F\u6301\u4FEE\u6539\u8BE5\u5B57\u6BB5\u3002"));
  return writeFrontmatterWithExpectedHash(app, path, expectedHash, (fm) => {
    if (field === "tags") {
      if (!Array.isArray(value)) throw new Error("\u6807\u7B7E\u5FC5\u987B\u662F\u5217\u8868\u3002");
      const tags = [...new Set(value.map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean))];
      if (tags.some((tag) => /\s/.test(tag))) throw new Error("\u6807\u7B7E\u4E0D\u80FD\u5305\u542B\u7A7A\u683C\u3002");
      fm.tags = tags;
      return;
    }
    if (typeof value !== "string") throw new Error("\u8BF7\u8F93\u5165\u6587\u672C\u503C\u3002");
    const text = value.trim();
    if (field === "current_gate" || field === "next_milestone") {
      const other = field === "current_gate" ? fm.next_milestone : fm.current_gate;
      if (!text && !(typeof other === "string" && other.trim())) throw new Error("\u5F53\u524D\u95E8\u69DB\u4E0E\u4E0B\u4E00\u91CC\u7A0B\u7891\u81F3\u5C11\u4FDD\u7559\u4E00\u9879\u3002");
    } else if (!text) throw new Error(`${PROPERTY_LABELS[field]}\u4E0D\u80FD\u4E3A\u7A7A\u3002`);
    fm[field] = text;
  });
}

// src/ui/modals/edit-problem-modal.ts
var EditProblemModal = class extends import_obsidian4.Modal {
  constructor(app, initial, submit, choices = {}) {
    super(app);
    this.initial = initial;
    this.submit = submit;
    this.choices = choices;
    __publicField(this, "saving", false);
  }
  close() {
    if (!this.saving) super.close();
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.titleEl.setText("\u7F16\u8F91\u7814\u7A76\u95EE\u9898");
    const status = createEditableChoiceField(this.contentEl, "problemStatus", this.initial.status, this.choices.status ?? getPropertySuggestions([], "problem", "status"));
    const stage = createEditableChoiceField(this.contentEl, "problemStage", this.initial.stage, this.choices.stage ?? getPropertySuggestions([], "problem", "stage"));
    const role = createModalField(this.contentEl, { key: "researchRole", control: "input", value: this.initial.researchRole }).input;
    const error = this.contentEl.createDiv({ cls: "rw-form-error" });
    error.setAttribute("role", "alert");
    const button = this.contentEl.createEl("button", { cls: "mod-cta rw-modal-button", text: "\u4FDD\u5B58\u95EE\u9898\u5C5E\u6027" });
    button.onclick = async () => {
      if (this.saving) return;
      error.setText("");
      const result = { status: status.getValue(), stage: stage.getValue(), researchRole: role.value.trim() };
      for (const [key, control, label] of [["status", status, "\u95EE\u9898\u72B6\u6001"], ["stage", stage, "\u7814\u7A76\u9636\u6BB5"], ["researchRole", role, "\u8D44\u6E90\u89D2\u8272"]]) {
        if (result[key] !== this.initial[key].trim() && !result[key]) {
          error.setText(`${label}\u4E0D\u80FD\u4E3A\u7A7A\u3002`);
          control.focus();
          return;
        }
      }
      this.saving = true;
      const controls = [...status.controls, ...stage.controls, role, button];
      controls.forEach((control) => {
        control.disabled = true;
      });
      try {
        await this.submit(result);
        this.saving = false;
        this.close();
      } catch (reason) {
        error.setText(reason instanceof Error ? reason.message : String(reason));
      } finally {
        this.saving = false;
        controls.forEach((control) => {
          control.disabled = false;
        });
      }
    };
    status.focus();
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/associate-problem-modal.ts
var import_obsidian5 = require("obsidian");
var AssociateProblemModal = class extends import_obsidian5.Modal {
  constructor(app, problems, submit) {
    super(app);
    this.problems = problems;
    this.submit = submit;
    __publicField(this, "saving", false);
  }
  close() {
    if (!this.saving) super.close();
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.titleEl.setText("\u5173\u8054\u5DF2\u6709\u7814\u7A76\u95EE\u9898");
    const select = createModalField(this.contentEl, { key: "associateProblem", control: "select", required: true }).input;
    for (const problem of this.problems) select.createEl("option", { value: problem.path, text: problem.title });
    const focusField = this.contentEl.createDiv({ cls: "rw-form-field rw-form-checkbox-field" });
    const focus = focusField.createEl("input", { type: "checkbox" });
    const label = focusField.createEl("label", { cls: "rw-form-label", text: "\u540C\u65F6\u8BBE\u4E3A\u672C\u9636\u6BB5\u7126\u70B9" });
    label.prepend(focus);
    focusField.createEl("small", { cls: "rw-form-description", text: `\u52FE\u9009\u540E\uFF0C\u8FD9\u4E2A\u95EE\u9898\u4F1A\u51FA\u73B0\u5728\u5F53\u524D\u9636\u6BB5\u7126\u70B9\u533A\u57DF\uFF1B\u6BCF\u4E2A\u9879\u76EE\u6700\u591A ${MAX_PROJECT_FOCUS} \u4E2A\u3002` });
    const error = this.contentEl.createDiv({ cls: "rw-form-error" });
    error.setAttribute("role", "alert");
    const button = this.contentEl.createEl("button", { cls: "mod-cta rw-modal-button", text: "\u5173\u8054\u5230\u5F53\u524D\u9879\u76EE" });
    button.onclick = async () => {
      if (this.saving) return;
      error.setText("");
      if (!select.value) {
        error.setText("\u6CA1\u6709\u53EF\u5173\u8054\u7684\u95EE\u9898\u3002");
        return;
      }
      this.saving = true;
      const controls = [select, focus, button];
      controls.forEach((control) => {
        control.disabled = true;
      });
      try {
        await this.submit(select.value, focus.checked);
        this.saving = false;
        this.close();
      } catch (reason) {
        error.setText(reason instanceof Error ? reason.message : String(reason));
      } finally {
        this.saving = false;
        controls.forEach((control) => {
          control.disabled = false;
        });
      }
    };
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/edit-goals-modal.ts
var import_obsidian6 = require("obsidian");
var EditGoalsModal = class extends import_obsidian6.Modal {
  constructor(app, initial, submit) {
    super(app);
    this.initial = initial;
    this.submit = submit;
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.titleEl.setText("\u7F16\u8F91\u9636\u6BB5\u76EE\u6807");
    const gate = createModalField(this.contentEl, { key: "currentGate", control: "textarea", value: this.initial.currentGate }).input;
    const milestone = createModalField(this.contentEl, { key: "nextMilestone", control: "textarea", value: this.initial.nextMilestone }).input;
    const button = this.contentEl.createEl("button", { cls: "mod-cta rw-modal-button", text: "\u4FDD\u5B58\u9636\u6BB5\u76EE\u6807" });
    button.onclick = async () => {
      if (!gate.value.trim() && !milestone.value.trim()) {
        new import_obsidian6.Notice("\u81F3\u5C11\u586B\u5199\u4E00\u4E2A\u76EE\u6807\u5B57\u6BB5\u3002");
        return;
      }
      await this.submit({ currentGate: gate.value.trim(), nextMilestone: milestone.value.trim() });
      this.close();
    };
    gate.focus();
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/edit-task-modal.ts
var import_obsidian7 = require("obsidian");
var EditTaskModal = class extends import_obsidian7.Modal {
  constructor(app, initial, submit) {
    super(app);
    this.initial = initial;
    this.submit = submit;
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.titleEl.setText("\u7F16\u8F91\u4EFB\u52A1");
    const status = createModalField(this.contentEl, { key: "taskStatus", control: "input", value: this.initial.status, required: true }).input;
    const priority = createModalField(this.contentEl, { key: "taskPriority", control: "input", value: this.initial.priority }).input;
    const due = createModalField(this.contentEl, { key: "taskDue", control: "input", value: this.initial.due }).input;
    const button = this.contentEl.createEl("button", { cls: "mod-cta rw-modal-button", text: "\u4FDD\u5B58\u4EFB\u52A1" });
    button.onclick = async () => {
      if (!status.value.trim()) {
        new import_obsidian7.Notice("\u72B6\u6001\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        return;
      }
      await this.submit({ status: status.value.trim(), priority: priority.value.trim(), due: due.value.trim() });
      this.close();
    };
    status.focus();
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/inbox-capture-modal.ts
var import_obsidian8 = require("obsidian");

// src/ui/components/association-picker.ts
function createAssociationPicker(container, options) {
  let selected = [...options.selected];
  const root = container.createDiv({ cls: "rw-association-picker rw-form-field" });
  const label = root.createEl("label", { cls: "rw-form-label", text: options.label });
  const search = root.createEl("input", { cls: "rw-modal-control", type: "search", placeholder: `\u641C\u7D22${options.label}` });
  search.setAttribute("aria-label", `\u641C\u7D22${options.label}`);
  const chips = root.createDiv({ cls: "rw-association-chips" });
  const list = root.createDiv({ cls: "rw-association-results" });
  list.setAttribute("role", "group");
  list.setAttribute("aria-label", options.label);
  const render = () => {
    chips.empty();
    list.empty();
    for (const link of selected) {
      const path = resolveAssociationPath(link, options.candidates);
      const candidate = options.candidates.find((item) => item.path === path);
      const chip = chips.createSpan({ cls: `rw-source-tag ${candidate ? "" : "is-unresolved"}` });
      chip.createSpan({ text: `${candidate?.title ?? link}${candidate?.archived ? "\uFF08\u5DF2\u5F52\u6863\uFF09" : candidate ? "" : "\uFF08\u672A\u89E3\u6790\uFF09"}` });
      const remove = chip.createEl("button", { text: "\xD7", attr: { "aria-label": `\u79FB\u9664\u5173\u8054 ${candidate?.title ?? link}` } });
      remove.onclick = () => {
        const focused = root.ownerDocument.activeElement === remove;
        selected = selected.filter((item) => item !== link);
        render();
        if (focused) (chips.querySelector("button") ?? search).focus();
      };
    }
    const query = search.value.trim().toLocaleLowerCase();
    const choices = options.candidates.filter((item) => (!item.archived || selected.some((link) => resolveAssociationPath(link, options.candidates) === item.path)) && `${item.title} ${item.path}`.toLocaleLowerCase().includes(query));
    for (const candidate of choices.slice(0, 40)) {
      const row = list.createEl("label", { cls: "rw-association-option" });
      row.dataset.path = candidate.path;
      const checkbox = row.createEl("input", { type: "checkbox" });
      checkbox.checked = selected.some((link) => resolveAssociationPath(link, options.candidates) === candidate.path);
      checkbox.disabled = candidate.archived === true;
      const body = row.createSpan();
      body.createEl("strong", { text: candidate.title });
      body.createEl("small", { text: candidate.path });
      checkbox.onchange = () => {
        const focused = root.ownerDocument.activeElement === checkbox;
        selected = selected.filter((link) => resolveAssociationPath(link, options.candidates) !== candidate.path);
        if (checkbox.checked) selected.push(`[[${candidate.path}]]`);
        render();
        if (focused) {
          const replacement = Array.from(list.querySelectorAll(".rw-association-option")).find((item) => item.dataset.path === candidate.path)?.querySelector("input");
          (replacement ?? search).focus();
        }
      };
    }
    if (!choices.length) list.createEl("small", { cls: "rw-muted", text: "\u6CA1\u6709\u53EF\u9009\u9879\uFF1B\u53EF\u4FDD\u7559\u73B0\u6709\u5173\u8054\u3002" });
    if (choices.length > 40) list.createEl("small", { cls: "rw-muted", text: "\u8F93\u5165\u66F4\u591A\u5173\u952E\u8BCD\u7F29\u5C0F\u9009\u62E9\u8303\u56F4\u3002" });
  };
  label.onclick = () => search.focus();
  search.oninput = render;
  render();
  return { root, getValue: () => [...selected] };
}

// src/model/capture-directories.ts
var CAPTURE_KINDS = ["paper", "idea", "note"];
function validateCaptureDirectory(value) {
  if (!value || /[\\\u0000-\u001f\u007f]/.test(value) || /^(\/|~(?:\/|$)|[a-z][a-z\d+.-]*:)/i.test(value) || value.split("/").some((segment) => !segment.trim() || segment === "." || segment === ".." || /^\.obsidian/i.test(segment))) {
    throw new Error("\u8BF7\u586B\u5199 Vault \u6839\u76EE\u5F55\u4E0B\u7684\u76F8\u5BF9\u76EE\u5F55\uFF0C\u4E0D\u80FD\u5305\u542B\u7EDD\u5BF9\u8DEF\u5F84\u3001\u7A7A\u8DEF\u5F84\u6BB5\u3001..\u3001\u53CD\u659C\u6760\u6216 Obsidian \u914D\u7F6E\u76EE\u5F55\u3002");
  }
}
function parseDirectoryDraft(value) {
  const directories = value.split(",").map((path) => path.trim()).filter(Boolean);
  directories.forEach(validateCaptureDirectory);
  return [...new Set(directories)];
}
function safeDirectories(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((path) => typeof path === "string").map((path) => path.trim()).filter((path) => {
    try {
      validateCaptureDirectory(path);
      return true;
    } catch {
      return false;
    }
  }))];
}
function normalizeCaptureDirectories(value) {
  const map2 = value && typeof value === "object" ? value : {};
  return { paper: safeDirectories(map2.paper), idea: safeDirectories(map2.idea), note: safeDirectories(map2.note) };
}
function captureDestinations(kind, configured, fallback) {
  const directories = normalizeCaptureDirectories(configured)[kind];
  return directories.length ? directories : safeDirectories(fallback);
}
function effectiveInputDirectories(configured, fallback) {
  const normalized = normalizeCaptureDirectories(configured);
  return [.../* @__PURE__ */ new Set([...safeDirectories(fallback), ...CAPTURE_KINDS.flatMap((kind) => normalized[kind])])];
}

// src/ui/modals/inbox-capture-modal.ts
var InboxCaptureModal = class extends import_obsidian8.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
    __publicField(this, "saving", false);
  }
  close() {
    if (!this.saving) super.close();
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.contentEl.addClass("rw-capture-modal");
    this.titleEl.setText(this.options.mode === "reference" ? "\u5F15\u7528\u5DF2\u6709\u7B14\u8BB0" : "\u65B0\u589E\u8D44\u6599");
    const form = this.contentEl;
    const title = createModalField(form, { key: "captureTitle", control: "input", required: true }).input;
    title.name = "title";
    const kind = createModalField(form, { key: "captureKind", control: "select" }).input;
    for (const [value, label] of [["idea", "\u60F3\u6CD5"], ["paper", "\u8BBA\u6587"], ["note", "\u7B14\u8BB0"]]) kind.createEl("option", { value, text: label });
    const preferred = this.options.kind ?? (this.options.mode === "reference" ? "note" : "idea");
    const configured = this.options.directories();
    kind.value = configured[preferred].length ? preferred : CAPTURE_KINDS.find((value) => configured[value].length) ?? preferred;
    kind.name = "kind";
    const directory = createModalField(form, { key: "captureDirectory", control: "select", required: true }).input;
    directory.name = "directory";
    const directoryHint = directory.parentElement.createEl("small", { cls: "rw-form-description rw-capture-destination" });
    directoryHint.setAttribute("aria-live", "polite");
    const directoryMessage = directory.parentElement.createDiv({ cls: "rw-form-error" });
    directoryMessage.setAttribute("aria-live", "polite");
    const showDirectory = () => {
      directoryHint.setText(directory.value ? `\u4FDD\u5B58\u5230\uFF1A${directory.value}` : "");
    };
    const updateDirectories = (requireReselection = false) => {
      const previous = directory.value;
      const choices = this.options.directories()[kind.value] ?? [];
      directory.empty();
      directoryMessage.setText("");
      if (!choices.length) {
        directory.createEl("option", { value: "", text: "\u5C1A\u672A\u914D\u7F6E\u4FDD\u5B58\u76EE\u5F55" });
        directoryMessage.setText("\u8BF7\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u914D\u7F6E\u8BE5\u7C7B\u578B\u7684\u4FDD\u5B58\u76EE\u5F55\u6216\u8D44\u6599\u9ED8\u8BA4\u76EE\u5F55\u3002");
      } else {
        if (requireReselection && !choices.includes(previous)) directory.createEl("option", { value: "", text: "\u76EE\u5F55\u5DF2\u53D8\u66F4\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9" });
        choices.forEach((value) => directory.createEl("option", { value, text: value }));
      }
      directory.value = choices.includes(previous) ? previous : requireReselection ? "" : choices[0] ?? "";
      directory.disabled = !choices.length;
      showDirectory();
    };
    kind.onchange = () => updateDirectories();
    directory.onchange = showDirectory;
    updateDirectories();
    let selectedNote;
    if (this.options.mode === "reference") {
      const group = form.createDiv({ cls: "rw-form-field" });
      group.createEl("label", { cls: "rw-form-label", text: "\u9009\u62E9\u539F\u7B14\u8BB0" });
      const search = group.createEl("input", { cls: "rw-modal-control rw-note-search", type: "search", placeholder: "\u641C\u7D22\u7B14\u8BB0\u6807\u9898\u6216\u8DEF\u5F84" });
      search.setAttribute("aria-label", "\u641C\u7D22\u5DF2\u6709\u7B14\u8BB0");
      const selected = group.createDiv({ cls: "rw-reference-selection" });
      const list = group.createDiv({ cls: "rw-association-results" });
      const render = () => {
        list.empty();
        const query = search.value.trim().toLocaleLowerCase();
        const choices = this.options.candidates.notes.filter((item) => `${item.title} ${item.path}`.toLocaleLowerCase().includes(query));
        for (const note of choices.slice(0, 20)) {
          const button = list.createEl("button", { cls: "rw-note-result", text: `${note.title} \xB7 ${note.path}` });
          button.type = "button";
          button.onclick = () => {
            if (!title.value || title.value === selectedNote?.title) title.value = note.title;
            selectedNote = note;
            selected.setText(`\u5DF2\u9009\u62E9\uFF1A${note.path}`);
          };
        }
        if (!choices.length) list.createEl("small", { text: "\u6CA1\u6709\u5339\u914D\u7684\u7B14\u8BB0\u3002" });
      };
      search.oninput = render;
      render();
    }
    const content = createModalField(form, { key: "captureContent", control: "textarea" }).input;
    content.name = "content";
    const source2 = this.options.mode === "new" ? createModalField(form, { key: "pendingSource", control: "input" }).input : void 0;
    if (source2) source2.name = "source";
    const projects = createAssociationPicker(form, { label: "\u5173\u8054\u9879\u76EE\uFF08\u53EF\u9009\uFF09", candidates: this.options.candidates.projects, selected: this.options.context?.projectPath ? [`[[${this.options.context.projectPath}]]`] : [] });
    const problems = createAssociationPicker(form, { label: "\u5173\u8054\u7814\u7A76\u95EE\u9898\uFF08\u53EF\u9009\uFF09", candidates: this.options.candidates.problems, selected: this.options.context?.problemPath ? [`[[${this.options.context.problemPath}]]`] : [] });
    const error = form.createDiv({ cls: "rw-form-error" });
    error.setAttribute("role", "alert");
    const actions = form.createDiv({ cls: "modal-button-container" });
    const cancel = actions.createEl("button", { text: "\u53D6\u6D88" });
    cancel.onclick = () => this.close();
    const save2 = actions.createEl("button", { cls: "mod-cta", text: "\u52A0\u5165\u6536\u4EF6\u7BB1" });
    save2.dataset.action = "save";
    const submit = async () => {
      if (this.saving) return;
      error.setText("");
      if (!title.value.trim()) {
        error.setText("\u8BF7\u8F93\u5165\u8D44\u6599\u6807\u9898\u3002");
        title.focus();
        return;
      }
      if (this.options.mode === "reference" && !selectedNote) {
        error.setText("\u8BF7\u9009\u62E9\u8981\u5F15\u7528\u7684\u539F\u7B14\u8BB0\u3002");
        return;
      }
      if (!CAPTURE_KINDS.includes(kind.value)) {
        error.setText("\u8BF7\u9009\u62E9\u6709\u6548\u7684\u8D44\u6599\u7C7B\u578B\u3002");
        return;
      }
      if (!directory.value || !this.options.directories()[kind.value].includes(directory.value)) {
        updateDirectories(true);
        error.setText("\u8BF7\u9009\u62E9\u8BE5\u7C7B\u578B\u5F53\u524D\u5DF2\u914D\u7F6E\u7684\u4FDD\u5B58\u76EE\u5F55\u3002");
        directory.focus();
        return;
      }
      this.saving = true;
      const controls = Array.from(form.querySelectorAll("input,textarea,select,button"));
      const disabled = controls.map((control) => control.disabled);
      controls.forEach((control) => {
        control.disabled = true;
      });
      try {
        await this.options.submit({ title: title.value.trim(), kind: kind.value, directory: directory.value, content: content.value.trim(), sourceValue: selectedNote ? `[[${selectedNote.path}]]` : source2?.value.trim() ?? "", projects: projects.getValue(), problems: problems.getValue() });
        this.saving = false;
        this.close();
      } catch (reason) {
        error.setText(reason instanceof Error ? reason.message : String(reason));
      } finally {
        this.saving = false;
        controls.forEach((control, index) => {
          control.disabled = disabled[index];
        });
        updateDirectories(true);
      }
    };
    save2.onclick = () => void submit();
    form.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
        event.preventDefault();
        void submit();
      }
    });
    title.focus();
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/inbox-associations-modal.ts
var import_obsidian9 = require("obsidian");
var InboxAssociationsModal = class extends import_obsidian9.Modal {
  constructor(app, initial, candidates, submit, options = {}) {
    super(app);
    this.initial = initial;
    this.candidates = candidates;
    this.submit = submit;
    this.options = options;
    __publicField(this, "saving", false);
  }
  close() {
    if (!this.saving) super.close();
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form");
    this.contentEl.addClass("rw-associations-modal");
    this.titleEl.setText("\u5173\u8054\u9879\u76EE\u4E0E\u7814\u7A76\u95EE\u9898");
    this.contentEl.createEl("p", { cls: "rw-muted", text: "\u53EF\u4EE5\u9009\u62E9\u591A\u9879\uFF1B\u5173\u8054\u5173\u7CFB\u4E0E\u4EF7\u503C\u786E\u8BA4\u72B6\u6001\u72EC\u7ACB\u3002" });
    const projects = createAssociationPicker(this.contentEl, { label: "\u9879\u76EE", candidates: this.candidates.projects, selected: this.initial.projects });
    const problems = createAssociationPicker(this.contentEl, { label: "\u7814\u7A76\u95EE\u9898", candidates: this.candidates.problems, selected: this.initial.problems });
    const error = this.contentEl.createDiv({ cls: "rw-form-error" });
    error.setAttribute("role", "alert");
    const actions = this.contentEl.createDiv({ cls: "modal-button-container" });
    const cancel = actions.createEl("button", { text: "\u53D6\u6D88" });
    cancel.onclick = () => this.close();
    const save2 = actions.createEl("button", { cls: "mod-cta", text: "\u4FDD\u5B58\u5173\u8054" });
    save2.dataset.action = "save";
    save2.onclick = async () => {
      if (save2.disabled) return;
      this.saving = true;
      error.setText("");
      const controls = Array.from(this.contentEl.querySelectorAll("input,button"));
      const disabled = controls.map((control) => control.disabled);
      controls.forEach((control) => {
        control.disabled = true;
      });
      try {
        await this.submit({ projects: projects.getValue(), problems: problems.getValue() });
        this.saving = false;
        this.close();
      } catch (reason) {
        error.setText(reason instanceof Error ? reason.message : String(reason));
      } finally {
        this.saving = false;
        controls.forEach((control, index) => {
          control.disabled = disabled[index];
        });
      }
    };
  }
  onClose() {
    this.contentEl.empty();
    this.options.onClose?.();
  }
};

// src/ui/inbox-writes.ts
function associationLinks(values) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean).map((value) => value.startsWith("[[") && value.endsWith("]]") ? value : `[[${value}]]`))];
}
function preserveCaptureContent(raw, content, placedInBody) {
  const notes = content.trim();
  if (!notes || placedInBody) return raw;
  const body = "\n" + templateBody(raw).replace(/\r\n/g, "\n") + "\n";
  if (body.includes("\n" + notes.replace(/\r\n/g, "\n") + "\n")) return raw;
  return raw + (raw.endsWith("\n") ? "\n" : "\n\n") + "## \u5907\u6CE8\n\n" + notes + "\n";
}
async function createInboxEntry(app, input, directory, templatePaths = {}) {
  if (!directory?.trim()) throw new Error("\u8BF7\u5148\u914D\u7F6E\u8D44\u6599\u4FDD\u5B58\u76EE\u5F55\u3002");
  validateCaptureDirectory(directory);
  validateMarkdownPath(`${directory}/entry.md`);
  const folder = app.vault.getAbstractFileByPath(directory);
  if (!folder || !("children" in folder)) throw new Error("\u914D\u7F6E\u7684\u8D44\u6599\u4FDD\u5B58\u76EE\u5F55\u4E0D\u5B58\u5728\u6216\u4E0D\u662F\u6587\u4EF6\u5939\uFF0C\u8BF7\u5148\u521B\u5EFA\u8BE5\u76EE\u5F55\u3002");
  const title = input.title.trim();
  if (!title) throw new Error("\u8BF7\u8F93\u5165\u8D44\u6599\u6807\u9898\u3002");
  if (!["paper", "idea", "note"].includes(input.kind)) throw new Error("\u8BF7\u9009\u62E9\u8D44\u6599\u7C7B\u578B\u3002");
  const basename2 = title.replace(/[\\/:*?"<>|\[\]#^]/g, "-").replace(/^\.+/, "").trim();
  if (!basename2) throw new Error("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u8D44\u6599\u6807\u9898\u3002");
  let path = `${directory}/${basename2}.md`;
  for (let suffix = 2; app.vault.getAbstractFileByPath(path); suffix++) path = `${directory}/${basename2} (${suffix}).md`;
  validateMarkdownPath(path);
  const targetBasename = path.split("/").pop().slice(0, -3);
  const fields = { type: "inbox", title, input_kind: input.kind, pending: true, processing_status: "pending", projects: associationLinks(input.projects), problems: associationLinks(input.problems), source: input.sourceValue.trim() };
  const builtIn = ["---", stringify3(fields).trim(), "---", "# " + title, "", input.content.trim(), ""].join(String.fromCharCode(10));
  const template = templatePaths[input.kind];
  const linkContext = (values) => {
    const value = values.find((item) => item.trim());
    const path2 = value?.replace(/^\[\[/, "").replace(/\]\]$/, "") ?? "";
    return { path: path2, title: path2.split("/").pop()?.replace(/\.md$/, "") ?? "" };
  };
  const projectRef = linkContext(input.projects), problemRef = linkContext(input.problems);
  if (template) {
    const rendered = await createConfiguredNote(app, template, directory, targetBasename, { title, name: title, content: input.content.trim(), kind: input.kind, source: input.sourceValue.trim(), project: projectRef.title, projectPath: projectRef.path, problem: problemRef.title, problemPath: problemRef.path, goal: "", question: "", status: "pending", stage: "", researchRole: "", date: localDate() }, builtIn);
    const next = preserveCaptureContent(applyFrontmatterPatch(rendered.content, fields), input.content, rendered.captureContentInBody === true);
    if (rendered.usedTemplater) {
      const file = app.vault.getFileByPath(rendered.path);
      if (!file) throw new Error("\u65E0\u6CD5\u53D6\u5F97\u6A21\u677F\u521B\u5EFA\u7684 Inbox \u6587\u4EF6\u3002");
      await app.vault.modify(file, next);
    } else await app.vault.create(rendered.path, next);
  } else await app.vault.create(path, applyFrontmatterPatch(builtIn, fields));
  return path;
}
function updateInboxAssociations(app, path, expectedHash, links2) {
  return writeFrontmatterWithExpectedHash(app, path, expectedHash, (fm) => {
    fm.projects = associationLinks(links2.projects);
    fm.problems = associationLinks(links2.problems);
    delete fm.project;
  });
}
function changeInboxState(app, path, expectedHash, status) {
  if (status !== "pending" && status !== "processed") return Promise.reject(new Error("\u8BF7\u9009\u62E9\u5F85\u5904\u7406\u6216\u5DF2\u5904\u7406\u3002"));
  return writeFrontmatterWithExpectedHash(app, path, expectedHash, (fm) => {
    fm.processing_status = status;
    fm.pending = status === "pending";
  });
}

// src/ui/components/property-editor.ts
var activeEditors = /* @__PURE__ */ new WeakMap();
function openPropertyEditor(anchor, options) {
  const doc = anchor.ownerDocument;
  const viewport = doc.defaultView;
  activeEditors.get(doc)?.();
  if (activeEditors.has(doc)) return activeEditors.get(doc);
  const root = doc.body.createDiv({ cls: `rw-property-editor ${viewport.innerWidth < 700 ? "is-mobile" : ""}` });
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", `\u7F16\u8F91${options.label}`);
  if (viewport.innerWidth < 700) root.setAttribute("aria-modal", "true");
  const rect = anchor.getBoundingClientRect();
  if (viewport.innerWidth >= 700) {
    root.style.left = `${Math.max(8, Math.min(rect.left, viewport.innerWidth - 340))}px`;
    root.style.top = `${Math.max(8, Math.min(rect.bottom + 6, viewport.innerHeight - 370))}px`;
  }
  root.createEl("strong", { cls: "rw-form-label", text: options.label });
  root.createEl("small", { cls: "rw-form-description", text: options.mode === "single" ? "\u9009\u62E9\u5DF2\u6709\u503C\uFF0C\u6216\u8F93\u5165\u65B0\u503C\u540E\u6309 Enter \u4FDD\u5B58\u3002" : options.mode === "tags" ? "\u8F93\u5165\u65B0\u6807\u7B7E\u540E\u6309 Enter \u6DFB\u52A0\uFF0C\u518D\u4FDD\u5B58\u3002" : "\u7F16\u8F91\u540E\u4FDD\u5B58\uFF1BCtrl/\u2318 + Enter \u4FDD\u5B58\u3002" });
  let tags = Array.isArray(options.value) ? [...options.value] : [];
  const chips = root.createDiv({ cls: "rw-association-chips" });
  const input = options.mode === "text" ? root.createEl("textarea", { cls: "rw-modal-textarea" }) : root.createEl("input", { cls: "rw-modal-control", type: "text" });
  input.setAttribute("aria-label", options.label);
  input.value = typeof options.value === "string" ? options.value : "";
  const list = root.createDiv({ cls: "rw-property-options" });
  list.setAttribute("role", "listbox");
  const error = root.createDiv({ cls: "rw-form-error" });
  error.setAttribute("role", "alert");
  const actions = root.createDiv({ cls: "rw-editor-actions" });
  const cancel = actions.createEl("button", { text: "\u53D6\u6D88" });
  const save2 = actions.createEl("button", { text: "\u4FDD\u5B58", cls: "mod-cta" });
  save2.dataset.action = "save";
  let saving = false;
  let closed = false;
  let highlighted = -1;
  let filtering = false;
  const close = () => {
    if (closed || saving) return;
    closed = true;
    root.remove();
    doc.removeEventListener("pointerdown", outside, true);
    doc.removeEventListener("keydown", keydown);
    if (activeEditors.get(doc) === close) activeEditors.delete(doc);
    const focus = anchor.isConnected ? anchor : anchor.id ? doc.getElementById(anchor.id) : null;
    focus?.focus();
  };
  const commit = async (value) => {
    if (saving || closed) return;
    saving = true;
    error.setText("");
    root.setAttribute("aria-busy", "true");
    root.querySelectorAll("button").forEach((button) => {
      button.disabled = true;
    });
    input.disabled = true;
    try {
      await options.onSave(value);
      saving = false;
      close();
    } catch (reason) {
      saving = false;
      root.removeAttribute("aria-busy");
      error.setText(reason instanceof Error ? reason.message : String(reason));
      root.querySelectorAll("button").forEach((button) => {
        button.disabled = false;
      });
      input.disabled = false;
      input.focus();
    }
  };
  const addTag = (value) => {
    const tag = value.trim().replace(/^#/, "");
    if (tag && !tags.includes(tag)) tags.push(tag);
    input.value = "";
    render();
    input.focus();
  };
  const render = () => {
    chips.empty();
    list.empty();
    highlighted = -1;
    if (options.mode === "tags") for (const tag of tags) {
      const chip = chips.createSpan({ cls: "rw-source-tag", text: tag });
      const remove = chip.createEl("button", { text: "\xD7", attr: { "aria-label": `\u79FB\u9664\u6807\u7B7E ${tag}` } });
      remove.onclick = () => {
        tags = tags.filter((item) => item !== tag);
        render();
      };
    }
    if (options.mode !== "text") {
      const query = filtering ? input.value.trim().toLocaleLowerCase() : "";
      const choices = [.../* @__PURE__ */ new Set([...typeof options.value === "string" && options.value ? [options.value] : [], ...options.choices])];
      for (const choice of choices.filter((item) => item.toLocaleLowerCase().includes(query) && (options.mode !== "tags" || !tags.includes(item))).slice(0, 30)) {
        const button = list.createEl("button", { cls: "rw-property-option", text: choice, attr: { role: "option", "aria-selected": "false" } });
        button.type = "button";
        button.onclick = () => options.mode === "tags" ? addTag(choice) : void commit(choice);
      }
    }
  };
  const outside = (event) => {
    const target = event.target;
    if (target?.closest?.("[data-column-toggle],[data-column-close],[data-column-resize]") && anchor.closest(".research-workbench")?.contains(target)) return;
    if (!root.contains(event.target)) close();
  };
  const keydown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (!root.contains(event.target)) return;
    if (event.key === "Tab") {
      const focusable = Array.from(root.querySelectorAll("input,textarea,button")).filter((element) => !element.disabled);
      const index = focusable.indexOf(doc.activeElement);
      if (event.shiftKey && index === 0) {
        event.preventDefault();
        focusable.at(-1)?.focus();
      } else if (!event.shiftKey && index === focusable.length - 1) {
        event.preventDefault();
        focusable[0]?.focus();
      }
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && options.mode !== "text") {
      event.preventDefault();
      const buttons = Array.from(list.querySelectorAll("button"));
      highlighted = !buttons.length ? -1 : highlighted < 0 ? event.key === "ArrowDown" ? 0 : buttons.length - 1 : (highlighted + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      buttons.forEach((button, index) => button.setAttribute("aria-selected", String(index === highlighted)));
      return;
    }
    if (event.key === "Enter" && event.target === input && !event.isComposing) {
      if (options.mode === "text" && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const selected = list.querySelector("[aria-selected=true]");
      if (options.mode === "tags") addTag(selected?.textContent ?? input.value);
      else void commit(selected?.textContent ?? input.value);
    }
  };
  cancel.onclick = close;
  save2.onclick = () => {
    if (options.mode === "tags" && input.value.trim()) addTag(input.value);
    void commit(options.mode === "tags" ? tags : input.value);
  };
  input.oninput = () => {
    filtering = true;
    render();
  };
  root.onclick = (event) => event.stopPropagation();
  doc.addEventListener("pointerdown", outside, true);
  doc.addEventListener("keydown", keydown);
  activeEditors.set(doc, close);
  render();
  input.focus();
  if (options.mode !== "tags") input.select();
  return close;
}

// src/ui/refresh-scheduler.ts
function createRefreshScheduler(schedule, delayMs = 250, maxWaitMs = 1500) {
  let timer;
  let deadline;
  let disposed = false;
  const clear = () => {
    if (timer !== void 0) clearTimeout(timer);
    if (deadline !== void 0) clearTimeout(deadline);
    timer = void 0;
    deadline = void 0;
  };
  const run = () => {
    clear();
    if (!disposed) schedule();
  };
  return {
    request() {
      if (disposed) return;
      if (timer !== void 0) clearTimeout(timer);
      timer = setTimeout(run, delayMs);
      if (deadline === void 0) deadline = setTimeout(run, Math.max(delayMs, maxWaitMs));
    },
    dispose() {
      disposed = true;
      clear();
    }
  };
}

// src/ui/scoped-file-cache.ts
var ScopedFileCache = class {
  constructor() {
    __publicField(this, "contents", /* @__PURE__ */ new Map());
  }
  async load(files, read, forcePaths = /* @__PURE__ */ new Set(), keepLoading = () => true) {
    const forcedEntries = /* @__PURE__ */ new Map();
    for (const path of forcePaths) {
      const previous = this.contents.get(path);
      if (previous) forcedEntries.set(path, previous);
      this.contents.delete(path);
    }
    if (!keepLoading()) return [];
    const active = new Set(files.map((file) => file.path));
    for (const path of this.contents.keys()) if (!active.has(path)) this.contents.delete(path);
    const out = [];
    for (const file of files) {
      if (!keepLoading()) return out;
      const stamp = `${file.stat.mtime}:${file.stat.size ?? ""}`;
      let entry = this.contents.get(file.path) ?? forcedEntries.get(file.path);
      if (!entry || entry.stamp !== stamp || forcePaths.has(file.path)) {
        const content = await read(file);
        if (!keepLoading()) return out;
        const cachedFile = entry?.file.content === content ? entry.file : { path: file.path, content, mtime: file.stat.mtime };
        cachedFile.mtime = file.stat.mtime;
        entry = { stamp, file: cachedFile };
        this.contents.set(file.path, entry);
      }
      out.push(entry.file);
    }
    return out;
  }
};

// src/ui/problem-candidates.ts
function getUnassociatedProblemCandidates(files, current, directories) {
  return files.filter((file) => file.path.endsWith(".md") && isPathInDirectories(file.path, directories) && !current.has(file.path)).map((file) => ({ path: file.path, title: file.path.split("/").pop()?.replace(/\.md$/, "") ?? file.path }));
}

// src/ui/column-layout.ts
var limits = { left: { min: 150, max: 360, initial: 220 }, right: { min: 190, max: 480, initial: 300 } };
function normalizeColumnPreferences(value) {
  const input = value && typeof value === "object" ? value : {};
  const width = (side) => {
    const value2 = input[side + "Width"];
    return typeof value2 === "number" && Number.isFinite(value2) ? Math.max(limits[side].min, Math.min(limits[side].max, value2)) : limits[side].initial;
  };
  return {
    leftWidth: width("left"),
    rightWidth: width("right"),
    leftCollapsed: input.leftCollapsed === true,
    rightCollapsed: input.rightCollapsed === true,
    focusMode: input.focusMode === true,
    ...input.preferredSide === "left" || input.preferredSide === "right" ? { preferredSide: input.preferredSide } : {}
  };
}
function fitColumns(width, preferences, hasRight) {
  if (width < 840) return { left: 0, right: 0, narrow: true };
  let left = preferences.leftCollapsed || preferences.focusMode ? 0 : preferences.leftWidth;
  let right = !hasRight || preferences.rightCollapsed || preferences.focusMode ? 0 : preferences.rightWidth;
  const budget = width - 360 - (left ? 8 : 0) - (right ? 8 : 0);
  if (left + right > budget) {
    const leftMin = left ? limits.left.min : 0, rightMin = right ? limits.right.min : 0;
    if (preferences.preferredSide === "left" && left) {
      left = Math.min(left, budget - rightMin);
      right = Math.min(right, budget - left);
    } else if (preferences.preferredSide === "right" && right) {
      right = Math.min(right, budget - leftMin);
      left = Math.min(left, budget - right);
    } else {
      const scale = Math.max(0, (budget - leftMin - rightMin) / Math.max(1, left + right - leftMin - rightMin));
      left = leftMin + (left ? left - leftMin : 0) * scale;
      right = rightMin + (right ? right - rightMin : 0) * scale;
    }
  }
  return { left, right, narrow: false };
}
function attachColumnLayout(root, initial, commit) {
  const win = root.ownerDocument.defaultView;
  const sidebar = root.querySelector(".rw-sidebar");
  const main = root.querySelector(".rw-main-column");
  const rail = root.querySelector(".rw-right-rail");
  const layout = root.querySelector(".rw-layout");
  const panels = { left: sidebar, right: rail };
  const toggles = { left: root.querySelector('[data-column-toggle="left"]'), right: root.querySelector('[data-column-toggle="right"]') };
  const focusButton = root.querySelector('[data-column-toggle="focus"]');
  const backdrop = root.ownerDocument.createElement("div");
  backdrop.className = "rw-column-backdrop";
  backdrop.hidden = true;
  layout.append(backdrop);
  let preferences = normalizeColumnPreferences(initial), disposed = false, drawer = null;
  let frame;
  let drag;
  const off = [];
  const listen = (el, type, callback) => {
    el.addEventListener(type, callback);
    off.push(() => el.removeEventListener(type, callback));
  };
  const measured = () => root.getBoundingClientRect().width;
  const fitted = () => fitColumns(measured(), preferences, !!rail);
  function closeDrawer(restore = true) {
    const previous = drawer;
    drawer = null;
    apply();
    if (restore && previous) toggles[previous]?.focus({ preventScroll: true });
  }
  function apply() {
    if (disposed) return;
    const geometry = fitted();
    if (!geometry.narrow) drawer = null;
    root.classList.toggle("rw-columns-narrow", geometry.narrow);
    root.classList.toggle("rw-has-right-column", !!rail);
    root.classList.toggle("rw-drawer-open", geometry.narrow && drawer !== null);
    root.style.setProperty("--rw-left-width", geometry.left + "px");
    root.style.setProperty("--rw-right-width", geometry.right + "px");
    root.style.setProperty("--rw-left-grip", geometry.left ? "8px" : "0px");
    root.style.setProperty("--rw-right-grip", geometry.right ? "8px" : "0px");
    root.style.setProperty("--rw-drawer-height", Math.max(120, win.innerHeight - Math.max(0, layout.getBoundingClientRect().top) - 12) + "px");
    for (const side of ["left", "right"]) {
      const panel = panels[side], visible = geometry.narrow ? drawer === side : geometry[side] > 0;
      if (panel) {
        panel.hidden = !visible;
        if (geometry.narrow && visible) {
          panel.setAttribute("role", "dialog");
          panel.setAttribute("aria-modal", "true");
          panel.setAttribute("aria-label", side === "left" ? "\u9879\u76EE\u5BFC\u822A" : "\u9879\u76EE\u6982\u89C8");
        } else {
          panel.removeAttribute("role");
          panel.removeAttribute("aria-modal");
        }
      }
      const toggle2 = toggles[side];
      if (toggle2) {
        toggle2.hidden = !panel;
        toggle2.textContent = (visible ? "\u6536\u8D77" : "\u663E\u793A") + (side === "left" ? "\u5BFC\u822A" : "\u6982\u89C8");
        toggle2.setAttribute("aria-expanded", String(visible));
      }
      const handle = root.querySelector('[data-column-resize="' + side + '"]');
      if (handle) {
        handle.hidden = geometry.narrow || !geometry[side];
        handle.setAttribute("role", "separator");
        handle.setAttribute("aria-orientation", "vertical");
        handle.setAttribute("aria-label", side === "left" ? "\u8C03\u6574\u5BFC\u822A\u680F\u5BBD\u5EA6" : "\u8C03\u6574\u6982\u89C8\u680F\u5BBD\u5EA6");
        const other = side === "left" ? "right" : "left";
        const maximum = Math.min(limits[side].max, measured() - 360 - (geometry.left ? 8 : 0) - (geometry.right ? 8 : 0) - (geometry[other] ? limits[other].min : 0));
        handle.setAttribute("aria-valuemin", String(limits[side].min));
        handle.setAttribute("aria-valuemax", String(Math.max(limits[side].min, Math.floor(maximum))));
        handle.setAttribute("aria-valuenow", String(Math.round(geometry[side])));
      }
    }
    backdrop.hidden = !geometry.narrow || !drawer;
    main.inert = !backdrop.hidden;
    focusButton?.setAttribute("aria-pressed", String(preferences.focusMode));
  }
  const save2 = () => {
    if (!disposed) commit({ ...preferences });
  };
  function toggle(side) {
    if (!panels[side]) return;
    if (fitted().narrow) {
      if (drawer === side) closeDrawer();
      else {
        drawer = side;
        apply();
        panels[side]?.querySelector("button,a,input,select,textarea")?.focus({ preventScroll: true });
      }
    } else {
      if (preferences.focusMode) preferences = { ...preferences, focusMode: false, leftCollapsed: side !== "left", rightCollapsed: side !== "right" };
      else preferences = { ...preferences, [side + "Collapsed"]: !preferences[side + "Collapsed"] };
      apply();
      save2();
    }
  }
  function resizeBase() {
    return { ...preferences };
  }
  function setWidth(side, value, base) {
    const geometry = fitColumns(measured(), base, !!rail), other = side === "left" ? "right" : "left";
    const maximum = Math.min(limits[side].max, measured() - 360 - (geometry.left ? 8 : 0) - (geometry.right ? 8 : 0) - (geometry[other] ? limits[other].min : 0));
    preferences = { ...base, [side + "Width"]: Math.max(limits[side].min, Math.min(maximum, value)), preferredSide: side };
    apply();
  }
  function flushDrag() {
    if (frame !== void 0) {
      win.cancelAnimationFrame(frame);
      frame = void 0;
    }
    if (!drag || disposed) return;
    if (drag.lastX === drag.startX) {
      preferences = { ...drag.base };
      apply();
      drag.changed = false;
      return;
    }
    setWidth(drag.side, drag.startWidth + (drag.lastX - drag.startX) * (drag.side === "left" ? 1 : -1), drag.base);
    drag.changed = JSON.stringify(preferences) !== JSON.stringify(drag.base);
  }
  function endDrag(persist) {
    if (!drag) return;
    if (persist) flushDrag();
    else if (frame !== void 0) {
      win.cancelAnimationFrame(frame);
      frame = void 0;
    }
    const ended = drag;
    drag = void 0;
    if (ended.target.hasPointerCapture?.(ended.pointer)) ended.target.releasePointerCapture(ended.pointer);
    root.classList.remove("rw-resizing-columns");
    if (persist && ended.changed) save2();
  }
  toggles.left && listen(toggles.left, "click", () => toggle("left"));
  toggles.right && listen(toggles.right, "click", () => toggle("right"));
  focusButton && listen(focusButton, "click", () => {
    preferences = { ...preferences, focusMode: !preferences.focusMode };
    drawer = null;
    apply();
    save2();
  });
  root.querySelectorAll("[data-column-close]").forEach((button) => listen(button, "click", () => toggle(button.dataset.columnClose)));
  for (const side of ["left", "right"]) {
    const handle = root.querySelector('[data-column-resize="' + side + '"]');
    if (!handle) continue;
    listen(handle, "pointerdown", (event) => {
      if (event.button !== 0 || fitted().narrow || disposed) return;
      endDrag(false);
      drag = { side, pointer: event.pointerId, startX: event.clientX, lastX: event.clientX, startWidth: fitted()[side], base: resizeBase(), target: handle, changed: false };
      handle.setPointerCapture?.(event.pointerId);
      root.classList.add("rw-resizing-columns");
      event.preventDefault();
    });
    listen(handle, "pointermove", (event) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      drag.lastX = event.clientX;
      if (frame === void 0) frame = win.requestAnimationFrame(() => {
        frame = void 0;
        flushDrag();
      });
    });
    listen(handle, "pointerup", () => endDrag(true));
    listen(handle, "pointercancel", () => endDrag(true));
    listen(handle, "lostpointercapture", () => endDrag(true));
    listen(handle, "dblclick", () => {
      setWidth(side, limits[side].initial, resizeBase());
      save2();
    });
    listen(handle, "keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
      event.preventDefault();
      const base = resizeBase();
      setWidth(side, event.key === "Home" ? limits[side].initial : fitted()[side] + (event.key === "ArrowRight" ? 16 : -16) * (side === "left" ? 1 : -1), base);
      save2();
    });
  }
  listen(root, "pointerdown", (event) => {
    if (drawer && event.target instanceof win.Node && !panels[drawer]?.contains(event.target) && !toggles[drawer]?.contains(event.target)) closeDrawer();
  });
  listen(root, "keydown", (event) => {
    if (!drawer) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeDrawer();
    } else if (event.key === "Tab") {
      const controls = Array.from(panels[drawer].querySelectorAll("button:not([disabled]),a[href],input:not([disabled]),select,textarea"));
      if (!controls.length) return;
      const first = controls[0], last = controls[controls.length - 1], active = root.ownerDocument.activeElement;
      if (event.shiftKey && (active === first || !panels[drawer].contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panels[drawer].contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  let previousWidth = measured();
  const observer = typeof win.ResizeObserver === "function" ? new win.ResizeObserver(() => {
    const width = measured();
    if (width !== previousWidth) {
      previousWidth = width;
      endDrag(false);
    }
    apply();
  }) : void 0;
  listen(win, "resize", () => {
    endDrag(false);
    apply();
  });
  observer?.observe(root);
  apply();
  return {
    update(value) {
      endDrag(false);
      preferences = normalizeColumnPreferences(value);
      apply();
    },
    dispose() {
      endDrag(false);
      disposed = true;
      off.splice(0).forEach((dispose) => dispose());
      observer?.disconnect();
      main.inert = false;
      backdrop.remove();
    }
  };
}

// src/ui/workbench-navigation.ts
var clone = (location) => JSON.parse(JSON.stringify(location));
var route = (location) => JSON.stringify([location.state.projectPath, location.state.panel, location.state.inboxAssociation, location.state.writing]);
var WorkbenchNavigation = class {
  constructor() {
    __publicField(this, "past", []);
    __publicField(this, "future", []);
  }
  get canGoBack() {
    return this.past.length > 0;
  }
  get canGoForward() {
    return this.future.length > 0;
  }
  back() {
    const value = this.past.at(-1);
    return value ? clone(value) : void 0;
  }
  forward() {
    const value = this.future.at(-1);
    return value ? clone(value) : void 0;
  }
  visit(current, next) {
    if (route(current) === route(next)) return false;
    if (this.past.length && route(this.past.at(-1)) === route(next)) {
      this.past.pop();
      this.future.push(clone(current));
    } else if (this.future.length && route(this.future.at(-1)) === route(next)) {
      this.future.pop();
      this.past.push(clone(current));
    } else {
      this.past.push(clone(current));
      this.future.length = 0;
    }
    if (this.past.length > 50) this.past.shift();
    if (this.future.length > 50) this.future.shift();
    return true;
  }
};
function restoreWorkbenchLocation(value, fallback) {
  const next = clone(fallback);
  if (!value || typeof value !== "object") return next;
  const saved = value;
  for (const key of ["projectPath", "query"]) if (typeof saved[key] === "string") next.state[key] = saved[key];
  for (const key of ["fullText", "includeArchived"]) if (typeof saved[key] === "boolean") next.state[key] = saved[key];
  for (const key of ["expandedNextSteps", "status", "stage", "researchRole", "sources"]) if (Array.isArray(saved[key])) next.state[key] = saved[key].filter((item) => typeof item === "string");
  if (["workspace", "goals", "records", "inbox", "project-note", "history", "writing"].includes(String(saved.panel))) next.state.panel = saved.panel;
  next.state.writing = void 0;
  if (saved.writing && typeof saved.writing === "object") {
    const writing = saved.writing;
    next.state.writing = {};
    if (typeof writing.selectedPath === "string") next.state.writing.selectedPath = writing.selectedPath;
    if (["introduction", "method", "experiments"].includes(String(writing.section))) next.state.writing.section = writing.section;
  }
  if (saved.history && typeof saved.history === "object") {
    const value2 = saved.history;
    const history = {};
    for (const key of ["selectedKey", "problemPath"]) if (typeof value2[key] === "string") history[key] = value2[key];
    if (typeof value2.page === "number" && Number.isFinite(value2.page)) history.page = Math.max(0, Math.floor(value2.page));
    if (typeof value2.zoom === "number" && Number.isFinite(value2.zoom)) history.zoom = Math.max(0.8, Math.min(1.5, value2.zoom));
    if (value2.mode === "graph" || value2.mode === "list") history.mode = value2.mode;
    next.state.history = history;
  }
  if (saved.problemFilter === "all" || saved.problemFilter === "focus") next.state.problemFilter = saved.problemFilter;
  if (["comfortable", "standard", "compact"].includes(String(saved.density))) next.state.density = saved.density;
  if (["pending", "processed", "all"].includes(String(saved.inboxView))) next.state.inboxView = saved.inboxView;
  if (["paper", "idea", "note", "all"].includes(String(saved.inboxKind))) next.state.inboxKind = saved.inboxKind;
  const association = saved.inboxAssociation;
  if (association === null) next.state.inboxAssociation = null;
  else if (association && ["project", "problem"].includes(String(association.kind)) && typeof association.path === "string") next.state.inboxAssociation = { kind: association.kind, path: association.path };
  if (typeof saved.scrollTop === "number" && Number.isFinite(saved.scrollTop)) next.scrollTop = Math.max(0, saved.scrollTop);
  return next;
}

// src/ui/project-focus-writes.ts
function setProjectProblemFocus(app, projectPath, problemPath, focused, expectedHash, files = app.vault.getMarkdownFiles()) {
  return writeFrontmatterWithExpectedHash(app, projectPath, expectedHash, (frontmatter) => {
    frontmatter.focus_problems = updateProblemFocus(frontmatter.focus_problems, problemPath, focused, files);
  });
}

// src/ui/settings-model.ts
var DEFAULT_SETTINGS = { progressHeading: "Research", density: "comfortable", accentMode: "theme", rightRail: "fixed", tagMode: "full", iconStyle: "linear", columnLayout: normalizeColumnPreferences(), templatePaths: DEFAULT_TEMPLATE_PATHS, captureDirectories: normalizeCaptureDirectories(void 0), ...DEFAULT_DATA_SCOPE };

// src/ui/modals/research-text-modal.ts
var import_obsidian10 = require("obsidian");
var ResearchTextModal = class extends import_obsidian10.Modal {
  constructor(app, title, fields, submit) {
    super(app);
    this.title = title;
    this.fields = fields;
    this.submit = submit;
    __publicField(this, "saving", false);
  }
  close() {
    if (!this.saving) super.close();
  }
  onOpen() {
    this.titleEl.setText(this.title);
    this.contentEl.addClass("rw-modal-form");
    const inputs = /* @__PURE__ */ new Map();
    for (const field of this.fields) {
      const label = this.contentEl.createEl("label", { cls: "rw-form-field" });
      label.createSpan({ cls: "rw-form-label", text: field.label });
      label.createEl("small", { cls: "rw-form-description", text: field.description });
      const input = label.createEl("textarea", { cls: "rw-modal-textarea" });
      input.name = field.key;
      input.value = field.value ?? "";
      input.rows = 3;
      inputs.set(field.key, input);
    }
    const error = this.contentEl.createDiv({ cls: "rw-form-error" });
    error.setAttribute("role", "alert");
    const actions = this.contentEl.createDiv({ cls: "modal-button-container" });
    actions.createEl("button", { text: "\u53D6\u6D88" }).onclick = () => this.close();
    const save2 = actions.createEl("button", { text: "\u4FDD\u5B58", cls: "mod-cta" });
    save2.dataset.action = "save";
    save2.onclick = async () => {
      if (this.saving) return;
      this.saving = true;
      error.setText("");
      const controls = Array.from(this.contentEl.querySelectorAll("button,textarea"));
      controls.forEach((control) => {
        control.disabled = true;
      });
      try {
        await this.submit(Object.fromEntries([...inputs].map(([key, input]) => [key, input.value.trim()])));
        this.saving = false;
        this.close();
      } catch (reason) {
        error.setText(reason instanceof Error ? reason.message : String(reason));
      } finally {
        this.saving = false;
        controls.forEach((control) => {
          control.disabled = false;
        });
      }
    };
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/research-anchor-modal.ts
var ResearchAnchorModal = class extends ResearchTextModal {
  constructor(app, initial, submit) {
    super(app, "\u9879\u76EE\u7814\u7A76\u65B9\u5411", [
      { key: "research_question", label: "\u5F53\u524D\u6838\u5FC3\u7814\u7A76\u95EE\u9898", description: "\u9879\u76EE\u6700\u7EC8\u5E0C\u671B\u56DE\u7B54\u4EC0\u4E48\uFF1F", value: initial.research_question },
      { key: "paper_claim", label: "\u6682\u5B9A\u8BBA\u6587\u8D21\u732E", description: "\u5E0C\u671B\u7528\u4EC0\u4E48\u8BC1\u636E\u652F\u6301\u4EC0\u4E48\u8D21\u732E\uFF1F\u53EF\u968F\u8BA4\u8BC6\u66F4\u65B0\u3002", value: initial.paper_claim }
    ], async (value) => {
      const patch = {};
      for (const key of ["research_question", "paper_claim"]) if (value[key] !== (initial[key] ?? "").trim()) patch[key] = value[key];
      if (Object.keys(patch).length) await submit(patch);
    });
  }
};

// src/ui/modals/validation-plan-modal.ts
var ValidationPlanModal = class extends ResearchTextModal {
  constructor(app, initial, submit) {
    const descriptions = { claim: "\u8FD9\u4E00\u6B65\u8981\u68C0\u9A8C\u54EA\u4E2A\u5224\u65AD\u6216\u5047\u8BBE\uFF1F", why: "\u5B83\u4E0E\u9879\u76EE\u76EE\u6807\u6709\u4EC0\u4E48\u5173\u7CFB\uFF1F\u4E3A\u4EC0\u4E48\u73B0\u5728\u505A\uFF1F", method: "\u91C7\u7528\u54EA\u4E9B\u65B9\u6CD5\u3001\u5BF9\u7167\u6216\u6D88\u878D\uFF1F", criteria: "\u54EA\u4E9B\u7ED3\u679C\u652F\u6301\u3001\u5426\u5B9A\u6216\u4ECD\u65E0\u6CD5\u533A\u5206\u8FD9\u4E2A\u5224\u65AD\uFF1F" };
    super(app, "\u95EE\u9898\u9A8C\u8BC1\u8BA1\u5212", VALIDATION_FIELDS.map(([key, label]) => ({ key, label, value: initial[key], description: descriptions[key] })), submit);
  }
};

// src/ui/modals/research-reasoning-modal.ts
var import_obsidian11 = require("obsidian");

// src/ui/components/research-reasoning-fields.ts
function createReasoningFields(container, options) {
  const initial = normalizeReasoning(options.initial), selected = new Map((initial.parents ?? []).map((parent) => [parent.path + "#" + parent.blockId, parent]));
  const wrapper = container.createEl("details", { cls: "rw-reasoning-fields" });
  wrapper.open = !options.collapsed;
  wrapper.createEl("summary", { text: "\u7814\u7A76\u63A8\u7406\u4E0E\u627F\u63A5\uFF08\u53EF\u9009\uFF09" });
  wrapper.createEl("p", { cls: "rw-form-description", text: "\u6B63\u6587\u8BB0\u5F55\u89C2\u5BDF\u4E0E\u7ED3\u679C\uFF1B\u8FD9\u91CC\u8865\u5145\u4E3A\u4F55\u505A\u3001\u5982\u4F55\u7406\u89E3\uFF0C\u4EE5\u53CA\u4E0B\u4E00\u6B65\u3002\u7559\u7A7A\u4E5F\u53EF\u5FEB\u901F\u8BB0\u5F55\u3002" });
  let inherit;
  if (options.inheritPlan) {
    const label = wrapper.createEl("label", { cls: "rw-form-field" });
    inherit = label.createEl("input", { type: "checkbox" });
    inherit.checked = true;
    inherit.name = "inheritPlan";
    label.appendText(" \u4FDD\u5B58\u65F6\u9644\u4E0A\u6240\u9009\u95EE\u9898\u7684\u5F53\u524D\u9A8C\u8BC1\u8BA1\u5212\u5FEB\u7167\uFF08\u5355\u72EC\u586B\u5199\u7684\u5B57\u6BB5\u4F18\u5148\uFF09");
  }
  const descriptions = { claim: "\u672C\u8F6E\u8981\u68C0\u9A8C\u4EC0\u4E48\u5224\u65AD\uFF1F", why: "\u4E3A\u4EC0\u4E48\u505A\uFF1F\u5B83\u5982\u4F55\u670D\u52A1\u9879\u76EE\u76EE\u6807\uFF1F", method: "\u600E\u4E48\u9A8C\u8BC1\uFF1F\u7528\u4E86\u54EA\u4E9B\u5BF9\u7167\uFF1F", criteria: "\u4E0D\u540C\u7ED3\u679C\u5206\u522B\u610F\u5473\u7740\u4EC0\u4E48\uFF1F", interpretation: "\u7ED3\u679C\u652F\u6301\u6216\u6539\u53D8\u4E86\u4EC0\u4E48\u8BA4\u8BC6\uFF1F\u8FD8\u5B58\u5728\u54EA\u4E9B\u89E3\u91CA\uFF1F", next: "\u63A5\u4E0B\u6765\u505A\u4EC0\u4E48\uFF0C\u4E3A\u4EC0\u4E48\uFF1F", linkReason: "\u524D\u9762\u7684\u54EA\u4E9B\u53D1\u73B0\u4F7F\u4F60\u51B3\u5B9A\u63A8\u8FDB\u672C\u8F6E\uFF1F" };
  const fields = /* @__PURE__ */ new Map();
  for (const [key, label] of REASONING_FIELDS) {
    const group = wrapper.createEl("label", { cls: "rw-form-field" });
    group.createSpan({ cls: "rw-form-label", text: label });
    group.createEl("small", { cls: "rw-form-description", text: descriptions[key] });
    const input = group.createEl("textarea", { cls: "rw-modal-textarea" });
    input.name = key;
    input.rows = 2;
    input.value = initial[key] ?? "";
    fields.set(key, input);
  }
  const decisionLabel = wrapper.createEl("label", { cls: "rw-form-field" });
  decisionLabel.createSpan({ cls: "rw-form-label", text: "\u63A8\u8FDB\u51B3\u5B9A" });
  const decision = decisionLabel.createEl("select", { cls: "rw-modal-control" });
  decision.name = "decision";
  Object.entries(RESEARCH_DECISIONS).forEach(([value, text]) => decision.createEl("option", { value, text }));
  decision.value = initial.decision ?? "uncertain";
  const parents = wrapper.createEl("details", { cls: "rw-research-parents" });
  parents.dataset.parents = "";
  parents.createEl("summary", { text: "\u9009\u62E9\u627F\u63A5\u8BB0\u5F55" });
  const list = parents.createDiv();
  let disabled = false, disposed = false, generation = 0, loaded = false;
  const setDisabled = (value) => {
    disabled = value;
    wrapper.querySelectorAll("input,textarea,select").forEach((control) => {
      control.disabled = value;
    });
  };
  const show = (records) => {
    list.empty();
    const candidates = buildResearchHistory(records).nodes.filter((node) => node.eligibleParent);
    const choices = new Map(candidates.map((node) => {
      const record = node.record;
      const value = { path: record.path, entryId: record.entryId, blockId: record.blockId, title: record.title };
      return [value.path + "#" + value.blockId, { value, text: (record.date ?? "") + " " + (record.time ?? "") + " \xB7 " + record.title }];
    }));
    selected.forEach((value, key) => {
      if (!choices.has(key)) choices.set(key, { value, text: (value.title ?? value.path) + "\uFF08\u5F53\u524D\u4E0D\u53EF\u7528\uFF0C\u53EF\u79FB\u9664\uFF09" });
    });
    if (!choices.size) list.createEl("p", { cls: "rw-muted", text: "\u6CA1\u6709\u53EF\u627F\u63A5\u7684\u7A33\u5B9A\u8BB0\u5F55\uFF1B\u65E7\u8BB0\u5F55\u53EF\u5148\u5728\u7814\u7A76\u5386\u7A0B\u4E2D\u8865\u5145\u63A8\u7406\u3002" });
    for (const [key, choice] of choices) {
      const label = list.createEl("label", { cls: "rw-parent-option" });
      const input = label.createEl("input", { type: "checkbox" });
      input.dataset.parentOption = "";
      input.checked = selected.has(key);
      input.disabled = disabled;
      label.appendText(choice.text);
      input.onchange = () => {
        if (input.checked) selected.set(key, choice.value);
        else selected.delete(key);
      };
    }
  };
  const load = async () => {
    if (loaded || disposed || !parents.open) return;
    loaded = true;
    const version = ++generation;
    list.setText("\u6B63\u5728\u52A0\u8F7D\u627F\u63A5\u8BB0\u5F55\u2026");
    try {
      const records = await options.loadParents();
      if (!disposed && version === generation) show(records);
    } catch (error) {
      if (!disposed && version === generation) {
        loaded = false;
        list.setText("\u52A0\u8F7D\u5931\u8D25\uFF1A" + String(error) + "\u3002\u6536\u8D77\u540E\u53EF\u91CD\u8BD5\u3002");
      }
    }
  };
  parents.ontoggle = () => void load();
  return {
    getValue: () => normalizeReasoning({ ...Object.fromEntries([...fields].map(([key, input]) => [key, input.value])), decision: decision.value, parents: [...selected.values()] }),
    inheritPlan: () => inherit?.checked === true,
    setDisabled,
    refreshParents: () => {
      generation++;
      loaded = false;
      if (parents.open) void load();
    },
    dispose: () => {
      disposed = true;
      generation++;
      parents.ontoggle = null;
    }
  };
}

// src/ui/modals/research-reasoning-modal.ts
var ResearchReasoningModal = class extends import_obsidian11.Modal {
  constructor(app, record, loadParents, submit) {
    super(app);
    this.record = record;
    this.loadParents = loadParents;
    this.submit = submit;
    __publicField(this, "saving", false);
    __publicField(this, "fields");
  }
  close() {
    if (!this.saving) super.close();
  }
  onOpen() {
    this.titleEl.setText("\u8865\u5145\u7814\u7A76\u63A8\u7406");
    this.contentEl.addClass("rw-modal-form");
    this.contentEl.createEl("p", { cls: "rw-form-description", text: "\u539F\u59CB\u89C2\u5BDF\u4E0E\u7ED3\u679C\uFF08\u53EA\u8BFB\uFF09 \xB7 " + (this.record.date ?? "") + " " + (this.record.time ?? "") });
    this.contentEl.createEl("pre", { cls: "rw-research-observation", text: this.record.body ?? this.record.title });
    this.fields = createReasoningFields(this.contentEl, { initial: this.record.reasoning, loadParents: this.loadParents });
    const error = this.contentEl.createDiv({ cls: "rw-form-error" });
    error.setAttribute("role", "alert");
    const actions = this.contentEl.createDiv({ cls: "modal-button-container" });
    const cancel = actions.createEl("button", { text: "\u53D6\u6D88" });
    cancel.onclick = () => this.close();
    const save2 = actions.createEl("button", { text: "\u4FDD\u5B58\u63A8\u7406\u8865\u5145", cls: "mod-cta" });
    save2.dataset.action = "save";
    save2.onclick = async () => {
      if (this.saving) return;
      this.saving = true;
      error.setText("");
      this.fields.setDisabled(true);
      save2.disabled = cancel.disabled = true;
      try {
        await this.submit(this.fields.getValue());
        this.saving = false;
        this.close();
      } catch (reason) {
        error.setText(reason instanceof Error ? reason.message : String(reason));
      } finally {
        this.saving = false;
        this.fields?.setDisabled(false);
        save2.disabled = cancel.disabled = false;
      }
    };
  }
  onClose() {
    this.fields?.dispose();
    this.contentEl.empty();
  }
};

// src/ui/progress-writes.ts
var import_obsidian13 = require("obsidian");

// src/ui/daily-note-config.ts
var import_obsidian12 = require("obsidian");
function normalizeProgressHeading(value) {
  return typeof value === "string" && value.trim() && !/[\r\n#]/.test(value) ? value.trim() : "Research";
}
async function readDailyNoteConfiguration(app) {
  const adapter = app.vault.adapter;
  if (!adapter || typeof adapter.exists !== "function" || typeof adapter.read !== "function") return {};
  const path = (app.vault.configDir || ".obsidian") + "/daily-notes.json";
  if (!await adapter.exists(path)) return {};
  let value;
  try {
    value = JSON.parse(await adapter.read(path));
  } catch {
    throw new Error("\u65E0\u6CD5\u8BFB\u53D6 Daily Notes \u914D\u7F6E\uFF0C\u8BF7\u68C0\u67E5\u65E5\u8BB0\u8BBE\u7F6E\u540E\u91CD\u8BD5\u3002");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Daily Notes \u914D\u7F6E\u683C\u5F0F\u65E0\u6548\u3002");
  const data = value;
  return { folder: typeof data.folder === "string" ? data.folder.trim() : void 0, format: typeof data.format === "string" && data.format.trim() ? data.format : void 0, template: typeof data.template === "string" ? data.template.trim() : void 0 };
}
function validateDailyNotePlan(plan) {
  validateCaptureDirectory(plan.directory);
  validateMarkdownPath(plan.path);
  if (plan.path !== plan.directory + "/" + plan.basename + ".md" || /[\\/\r\n]/.test(plan.basename)) throw new Error("\u65E5\u8BB0\u76EE\u6807\u8DEF\u5F84\u65E0\u6548\u3002");
  if (!plan.recordDirectories.length || !isPathInDirectories(plan.path, plan.recordDirectories)) throw new Error("\u65E5\u8BB0\u76EE\u5F55\u4E0D\u5728\u8FDB\u5C55\u8BB0\u5F55\u8303\u56F4\u5185\uFF0C\u8BF7\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u914D\u7F6E\u5BF9\u5E94\u7684\u8FDB\u5C55\u8BB0\u5F55\u76EE\u5F55\u3002");
  plan.recordDirectories.forEach(validateCaptureDirectory);
  if (!plan.sectionHeading.trim() || /[\r\n#]/.test(plan.sectionHeading)) throw new Error("\u7814\u7A76\u8BB0\u5F55\u6807\u9898\u5FC5\u987B\u662F\u5355\u884C\u6807\u9898\uFF0C\u4E0D\u5305\u542B #\u3002");
  if (plan.templatePath) {
    validateTemplatePath(plan.templatePath);
    validateCaptureDirectory(plan.templatePath);
  }
}
async function resolveDailyNotePlan(app, settings, now = /* @__PURE__ */ new Date()) {
  if (!settings.recordDirectories.length) throw new Error("\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u914D\u7F6E\u8FDB\u5C55\u8BB0\u5F55\u76EE\u5F55\u3002");
  const configuration = await readDailyNoteConfiguration(app);
  const folder = configuration.folder ?? settings.recordDirectories[0];
  validateCaptureDirectory(folder);
  const filename = import_obsidian12.moment.utc(now).local().format(configuration.format ?? "YYYY-MM-DD");
  const path = folder + "/" + filename + ".md";
  const split = path.lastIndexOf("/");
  const templatePath = configuration.template ? configuration.template.endsWith(".md") ? configuration.template : configuration.template + ".md" : "";
  const plan = { path, directory: path.slice(0, split), basename: path.slice(split + 1, -3), date: localDate(now), time: import_obsidian12.moment.utc(now).local().format("HH:mm"), sectionHeading: settings.progressHeading?.trim() || "Research", templatePath, recordDirectories: [...settings.recordDirectories], now: new Date(now) };
  validateDailyNotePlan(plan);
  return plan;
}
function dailyPlanKey(plan) {
  return JSON.stringify([plan.path, plan.templatePath, plan.sectionHeading]);
}

// src/ui/progress-writes.ts
var writes = /* @__PURE__ */ new WeakMap();
function renderDailyTemplate(raw, plan) {
  const content = raw.replace(/\{\{\s*(date|time|title)(?::([^}]+))?\s*\}\}/g, (_match, name, format) => name === "title" ? plan.basename : import_obsidian13.moment.utc(plan.now).local().format(format?.trim() || (name === "date" ? "YYYY-MM-DD" : "HH:mm")));
  if (/\{\{[\s\S]*?\}\}/.test(content)) throw new Error("\u65E5\u8BB0\u6A21\u677F\u5305\u542B\u672A\u8BC6\u522B\u7684\u53D8\u91CF\uFF0C\u8BF7\u4F7F\u7528\u65E5\u671F\u3001\u65F6\u95F4\u3001\u6807\u9898\u53D8\u91CF\u6216 Templater\u3002");
  return content;
}
function unexpandedTemplate(raw) {
  let fence = "";
  for (const line of raw.split(/\r?\n/)) {
    const marker2 = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker2) {
      if (!fence) fence = marker2[1];
      else if (marker2[1][0] === fence[0] && marker2[1].length >= fence.length && !marker2[2].trim()) fence = "";
      continue;
    }
    if (!fence && /<%/.test(line.replace(/`[^`]*`/g, ""))) return true;
  }
  return false;
}
async function ensureFolder(app, directory) {
  let path = "";
  for (const part of directory.split("/")) {
    path = path ? path + "/" + part : part;
    const existing = app.vault.getAbstractFileByPath(path);
    if (existing) {
      if (!("children" in existing)) throw new Error("\u65E5\u8BB0\u76EE\u5F55\u88AB\u6587\u4EF6\u5360\u7528\uFF1A" + path);
      continue;
    }
    try {
      await app.vault.createFolder(path);
    } catch (error) {
      const folder = app.vault.getAbstractFileByPath(path);
      if (!folder || !("children" in folder)) throw error;
    }
  }
}
async function save(app, plan, draft, references) {
  validateDailyNotePlan(plan);
  if (draft.date !== plan.date || draft.time !== plan.time) throw new Error("\u8BB0\u5F55\u65E5\u671F\u6216\u65F6\u95F4\u4E0E\u663E\u793A\u7684\u76EE\u6807\u4E0D\u4E00\u81F4\u3002");
  appendProgressRecord("", draft, plan.sectionHeading, references);
  let file = app.vault.getFileByPath(plan.path), owned, initial = "", expandVariables = false;
  if (!file) {
    let rawTemplate = "";
    if (plan.templatePath) {
      const template = app.vault.getFileByPath(plan.templatePath);
      if (!template || template.extension !== "md") throw new Error("\u627E\u4E0D\u5230\u65E5\u8BB0\u6A21\u677F\uFF1A" + plan.templatePath);
      rawTemplate = await app.vault.read(template);
    }
    const templater = plan.templatePath && templateUsesTemplater(rawTemplate);
    initial = templater ? "" : plan.templatePath ? renderDailyTemplate(rawTemplate, plan) : "# " + plan.basename + "\n";
    if (!templater) validateTemplateFrontmatter(initial);
    await ensureFolder(app, plan.directory);
    if (templater) {
      const result = await createConfiguredNote(app, plan.templatePath, plan.directory, plan.basename, { title: plan.basename, date: plan.date, time: plan.time }, initial);
      file = app.vault.getFileByPath(result.path);
      if (!file) throw new Error("\u65E0\u6CD5\u53D6\u5F97\u6A21\u677F\u521B\u5EFA\u7684\u65E5\u8BB0\u3002");
      initial = result.content;
      owned = file;
      expandVariables = true;
    } else {
      try {
        file = await app.vault.create(plan.path, initial);
        owned = file;
      } catch (error) {
        file = app.vault.getFileByPath(plan.path);
        if (!file) throw error;
      }
    }
  }
  try {
    let entry;
    await app.vault.process(file, (raw) => {
      if (unexpandedTemplate(raw)) throw new Error("\u65E5\u8BB0\u6A21\u677F\u5C1A\u672A\u6267\u884C\u5B8C\u6210\uFF0C\u8BF7\u5904\u7406\u6A21\u677F\u540E\u91CD\u8BD5\uFF1B\u8FDB\u5C55\u6B63\u6587\u5DF2\u4FDD\u7559\u3002");
      const prepared = expandVariables ? renderDailyTemplate(raw, plan) : raw;
      validateTemplateFrontmatter(prepared);
      const result = appendProgressRecord(prepared, draft, plan.sectionHeading, references);
      entry = result.entry;
      return result.content;
    });
    if (!entry) throw new Error("\u672A\u80FD\u5B9A\u4F4D\u4FDD\u5B58\u7684\u8FDB\u5C55\u8BB0\u5F55\u3002");
    return { path: plan.path, entry: { ...entry, path: plan.path } };
  } catch (error) {
    if (owned && app.vault.getFileByPath(plan.path) === owned) {
      const current = await app.vault.read(owned).catch(() => void 0);
      if (current === initial && typeof app.vault.delete === "function") await app.vault.delete(owned);
    }
    throw error;
  }
}
function serializeProgressWrite(app, path, operation) {
  let queue = writes.get(app);
  if (!queue) {
    queue = /* @__PURE__ */ new Map();
    writes.set(app, queue);
  }
  const previous = queue.get(path) ?? Promise.resolve();
  const task = previous.catch(() => {
  }).then(operation);
  queue.set(path, task);
  const clear = () => {
    if (queue.get(path) === task) queue.delete(path);
  };
  void task.then(clear, clear);
  return task;
}
function serializeResearchWrite(app, operation) {
  return serializeProgressWrite(app, "research-relationships", operation);
}
function saveProgressRecord(app, plan, draft, references = app.vault.getMarkdownFiles()) {
  return serializeProgressWrite(app, plan.path, () => save(app, plan, draft, references));
}

// src/ui/research-writes.ts
function checkScope(path, roots, settings) {
  validateMarkdownPath(path);
  if (!isPathInDirectories(path, roots) || Object.values(settings.templatePaths).includes(path)) throw new Error("\u6587\u4EF6\u5DF2\u79BB\u5F00\u914D\u7F6E\u8303\u56F4\u6216\u5C5E\u4E8E\u6A21\u677F\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u3002");
}
async function writeResearchAnchor(app, path, expectedHash, patch, settings) {
  checkScope(path, settings.projectDirectories, settings);
  await writeFrontmatterWithExpectedHash(app, path, expectedHash, (fields) => {
    if (fields.type !== "project") throw new Error("\u6587\u4EF6\u5DF2\u4E0D\u662F\u9879\u76EE\u3002");
    for (const key of ["research_question", "paper_claim"]) if (patch[key] !== void 0) fields[key] = patch[key].trim();
  });
}
async function writeProblemPlan(app, path, expectedHash, plan, settings) {
  checkScope(path, settings.problemDirectories, settings);
  const file = app.vault.getFileByPath(path);
  if (!file) throw new Error("\u627E\u4E0D\u5230\u95EE\u9898\u6587\u4EF6\u3002");
  await app.vault.process(file, (raw) => {
    assertExpectedHash(raw, expectedHash);
    if (parseNote({ path, content: raw }).frontmatter.type !== "problem") throw new Error("\u6587\u4EF6\u5DF2\u4E0D\u662F\u7814\u7A76\u95EE\u9898\u3002");
    return writeValidationPlan(raw, plan);
  });
}
function writeRecordReasoning(app, expected, reasoning, settings, records, at) {
  return serializeResearchWrite(app, async () => {
    checkScope(expected.path, settings.recordDirectories, settings);
    const fresh = await records();
    validateResearchParents({ path: expected.path, entryId: expected.id, blockId: expected.blockId }, reasoning.parents ?? [], fresh);
    return serializeProgressWrite(app, expected.path, async () => {
      const file = app.vault.getFileByPath(expected.path);
      if (!file) throw new Error("\u627E\u4E0D\u5230\u539F\u59CB\u8BB0\u5F55\u3002");
      let entry;
      await app.vault.process(file, (raw) => {
        const result = annotateProgressEntry({ path: expected.path, content: raw }, expected, reasoning, { id: globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2), at }, settings.progressHeading);
        entry = result.entry;
        return result.content;
      });
      if (!entry) throw new Error("\u672A\u80FD\u5B9A\u4F4D\u4FDD\u5B58\u7684\u8BB0\u5F55\u3002");
      return { path: expected.path, entry };
    });
  });
}

// src/model/writing-markdown.ts
var regions = ["argument", ...WRITING_SECTIONS, "materials", "manuscript"];
var labels = [["currentExercise", "Current exercise"], ["state", "State"], ["outline", "Outline"], ["attempt", "Prose attempt"], ["evidenceGap", "Evidence and gaps"], ["feedback", "Feedback"], ["nextRevision", "Next revision"]];
var argumentLabels = [["supportingClaims", "Supporting claims"], ["evidenceGaps", "Evidence gaps"]];
var materialLabels = [["source", "Source"], ["section", "Section"], ["purpose", "Purpose"]];
var marker = (id, close = false) => `<!-- ${close ? "/" : ""}workbench-writing:${id} -->`;
var block = (raw, id) => ownedMarkdownBlock(raw, marker(id), marker(id, true), true);
var eolOf = (raw) => raw.includes("\r\n") ? "\r\n" : "\n";
function inspect(raw) {
  const rows = scanMarkdownLines(raw);
  if (rows.at(-1)?.openAfter) throw new Error("\u539F\u6587\u5B58\u5728\u672A\u95ED\u5408\u7684\u4EE3\u7801\u5757\u3001\u6CE8\u91CA\u6216 YAML\u3002");
  const bounds = regions.flatMap((id) => {
    const b = block(raw, id);
    return b ? [b] : [];
  }).sort((a, b) => a.start - b.start);
  for (let i = 1; i < bounds.length; i++) if (bounds[i].start < bounds[i - 1].end) throw new Error("\u5199\u4F5C\u533A\u5757\u91CD\u53E0\uFF0C\u8BF7\u68C0\u67E5\u539F\u6587\u3002");
}
function renderBlock(id, body, eol) {
  return [marker(id), body.trimEnd(), marker(id, true), ""].join(eol);
}
function fieldsText(fields, values) {
  return fields.flatMap(([key, label]) => [`#### ${label}`, "", String(values[key] ?? ""), ""]).join("\n");
}
function replaceBlock(raw, id, body) {
  inspect(raw);
  const b = block(raw, id);
  if (!b) throw new Error("\u8BF7\u5148\u542F\u7528\u5199\u4F5C\u7EC3\u4E60\u3002");
  return raw.slice(0, b.start) + renderBlock(id, body.replace(/\r?\n/g, eolOf(raw)), eolOf(raw)) + raw.slice(b.end);
}
function patchFields(raw, fields, patch) {
  let result = raw;
  const eol = eolOf(raw);
  for (const [key, label] of fields) {
    if (patch[key] === void 0) continue;
    const text = String(patch[key]);
    if (scanMarkdownLines(text, false).at(-1)?.openAfter || text.includes("workbench-writing:")) throw new Error("\u5B57\u6BB5\u542B\u672A\u95ED\u5408 Markdown \u6216\u4FDD\u7559\u7684\u5199\u4F5C\u533A\u5757\u6807\u8BB0\u3002");
    const rows = scanMarkdownLines(result, false), headings = rows.filter((row) => {
      const h2 = markdownHeading(row);
      return h2?.[1].length === 4 && markdownHeadingText(h2) === label;
    });
    if (headings.length > 1) throw new Error("\u5199\u4F5C\u5B57\u6BB5\u91CD\u590D\uFF0C\u8BF7\u5728\u539F\u6587\u4E2D\u6574\u7406\u3002");
    const h = headings[0];
    const rendered = text.replace(/\r?\n/g, eol) + eol + eol;
    if (h) {
      const end2 = rows.find((row) => row.start >= h.end && !!markdownHeading(row) && markdownHeading(row)[1].length <= 4)?.start ?? result.length;
      result = result.slice(0, h.end) + eol + rendered + result.slice(end2);
    } else result = result.trimEnd() + eol + eol + "#### " + label + eol + eol + rendered;
  }
  return result;
}
function planWritingInitialization(raw) {
  inspect(raw);
  let content = raw;
  const additions = [];
  const eol = eolOf(raw);
  for (const id of regions) {
    if (block(raw, id)) continue;
    const title = id === "argument" ? "Argument Map" : id === "materials" ? "Materials" : id === "manuscript" ? "Manuscript" : id[0].toUpperCase() + id.slice(1) + " Practice";
    const matches = scanMarkdownLines(raw).filter((row) => {
      const h = markdownHeading(row);
      return h?.[1].length === 2 && markdownHeadingText(h) === title;
    });
    if (matches.length > 1) throw new Error("\u7ED3\u6784\u6807\u9898\u91CD\u590D\uFF1A" + title + "\uFF0C\u8BF7\u5148\u6574\u7406\u539F\u6587\u3002");
    const body = id === "argument" ? fieldsText(argumentLabels, {}) : WRITING_SECTIONS.includes(id) ? "\u7EC3\u4E60\u8DEF\u5F84\uFF1A" + WRITING_GUIDES[id] + "\n\n" + fieldsText(labels, { state: "todo" }) : id === "manuscript" ? "\u6B63\u6587\u53EF\u4FDD\u7559\u5728\u539F\u4F4D\u7F6E\uFF1B\u5728\u8FD9\u91CC\u94FE\u63A5\u5DF2\u7A33\u5B9A\u7684\u6BB5\u843D\u3002" : "";
    content += (content.endsWith(eol + eol) ? "" : eol + eol) + (matches.length ? "" : "## " + title + eol + eol) + renderBlock(id, body.replace(/\n/g, eol), eol);
    additions.push(title);
  }
  return { content, additions, changed: content !== raw };
}
function readWritingLab(file) {
  const note = parseNote(file), fm = note.frontmatter;
  const result = {
    path: file.path,
    title: titleFor(note),
    kind: typeof fm.kind === "string" ? fm.kind : void 0,
    stage: WRITING_STAGES.includes(fm.writing_stage) ? fm.writing_stage : void 0,
    centralClaim: typeof fm.central_claim === "string" ? fm.central_claim : "",
    audience: typeof fm.audience === "string" ? fm.audience : "",
    initialized: false,
    argument: { supportingClaims: "", evidenceGaps: "" },
    practice: { introduction: {}, method: {}, experiments: {} },
    materials: [],
    diagnostics: [],
    regionLines: {}
  };
  try {
    inspect(file.content);
    for (const id of regions) {
      const b = block(file.content, id);
      if (!b) continue;
      result.regionLines[id] = file.content.slice(0, b.start).split("\n").length - 1;
      if (id === "argument") Object.assign(result.argument, readMarkdownFields(b.body, 4, argumentLabels));
      if (WRITING_SECTIONS.includes(id)) result.practice[id] = readMarkdownFields(b.body, 4, labels);
    }
    const mb = block(file.content, "materials");
    if (mb) {
      const rows = scanMarkdownLines(mb.body, false);
      const ids = rows.flatMap((row) => {
        const m = row.outside ? row.text.trim().match(/^<!-- workbench-writing:material:([\w-]+) -->$/) : null;
        return m ? [m[1]] : [];
      });
      const ends = rows.filter((row) => row.outside && /^<!-- \/workbench-writing:material:/.test(row.text.trim()));
      if (ids.length !== new Set(ids).size || ends.length !== ids.length) throw new Error("\u7D20\u6750\u6807\u8BB0\u91CD\u590D\u6216\u4E0D\u5B8C\u6574\u3002");
      let priorEnd = -1;
      for (const id of ids) {
        const b = block(mb.body, "material:" + id);
        if (!b || b.start < priorEnd) throw new Error("\u7D20\u6750\u533A\u5757\u91CD\u53E0\u3002");
        priorEnd = b.end;
        const values = readMarkdownFields(b.body, 4, materialLabels);
        if (!values.source || !["general", ...WRITING_SECTIONS].includes(values.section ?? "")) throw new Error("\u7D20\u6750\u6765\u6E90\u6216\u7AE0\u8282\u65E0\u6548\uFF1A" + id);
        result.materials.push({ id, source: values.source, section: values.section, purpose: values.purpose ?? "" });
      }
    }
    result.initialized = regions.every((id) => !!block(file.content, id));
  } catch (error) {
    result.diagnostics.push(error instanceof Error ? error.message : String(error));
  }
  result.legacyMaterials = stringLinks(fm.materials);
  if (fm.materials) result.diagnostics.push("\u5B58\u5728\u65E7\u7684 frontmatter materials\uFF1B\u539F\u503C\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u5728\u539F\u6587\u68C0\u67E5\u5E76\u663E\u5F0F\u5BFC\u5165\u3002");
  return result;
}
function writeWritingPractice(raw, section, patch) {
  if (!WRITING_SECTIONS.includes(section)) throw new Error("\u5199\u4F5C\u7AE0\u8282\u65E0\u6548\u3002");
  if (patch.state && !["todo", "draft", "ready"].includes(patch.state)) throw new Error("\u7EC3\u4E60\u72B6\u6001\u65E0\u6548\u3002");
  const b = block(raw, section);
  if (!b) throw new Error("\u8BF7\u5148\u542F\u7528\u5199\u4F5C\u7EC3\u4E60\u3002");
  return replaceBlock(raw, section, patchFields(b.body, labels, patch));
}
function writeWritingArgument(raw, patch) {
  const b = block(raw, "argument");
  if (!b) throw new Error("\u8BF7\u5148\u542F\u7528\u5199\u4F5C\u7EC3\u4E60\u3002");
  return replaceBlock(raw, "argument", patchFields(b.body, argumentLabels, patch));
}
function writeWritingMaterial(raw, change) {
  const snapshot = readWritingLab({ path: "writing.md", content: raw });
  if (snapshot.diagnostics.some((x) => !x.startsWith("\u5B58\u5728\u65E7"))) throw new Error(snapshot.diagnostics.join("\n"));
  const mb = block(raw, "materials");
  if (!mb) throw new Error("\u8BF7\u5148\u542F\u7528\u5199\u4F5C\u7EC3\u4E60\u3002");
  const id = change.action === "remove" ? change.id : change.value.id;
  if (!/^[\w-]+$/.test(id)) throw new Error("\u7D20\u6750 ID \u65E0\u6548\u3002");
  const old = block(mb.body, "material:" + id);
  let next = mb.body;
  if (change.action === "remove") {
    if (!old) throw new Error("\u7D20\u6750\u5DF2\u4E0D\u5B58\u5728\u3002");
    next = next.slice(0, old.start) + next.slice(old.end);
  } else {
    const v = change.value;
    if (!/^\[\[[^\r\n]+\]\]$/.test(v.source) || !["general", ...WRITING_SECTIONS].includes(v.section)) throw new Error("\u8BF7\u9009\u62E9\u6709\u6548\u7D20\u6750\u94FE\u63A5\u548C\u7AE0\u8282\u3002");
    if (snapshot.materials.some((m) => m.id !== id && m.source === v.source && m.section === v.section)) throw new Error("\u8BE5\u7AE0\u8282\u5DF2\u6709\u540C\u4E00\u7D20\u6750\u3002");
    const body = patchFields(old?.body ?? "", materialLabels, v);
    if (body.includes("workbench-writing:")) throw new Error("\u7D20\u6750\u5185\u5BB9\u5305\u542B\u4FDD\u7559\u6807\u8BB0\u3002");
    const text = renderBlock("material:" + id, body, eolOf(raw));
    next = old ? next.slice(0, old.start) + text + next.slice(old.end) : next.trimEnd() + eolOf(raw) + eolOf(raw) + text;
  }
  return replaceBlock(raw, "materials", next);
}
function importWritingMaterials(raw) {
  const snapshot = readWritingLab({ path: "writing.md", content: raw });
  let next = raw;
  for (const source2 of snapshot.legacyMaterials ?? []) {
    if (snapshot.materials.some((m) => m.source === source2)) continue;
    let id = "legacy-" + (snapshot.materials.length + 1);
    while (readWritingLab({ path: "writing.md", content: next }).materials.some((m) => m.id === id)) id += "-next";
    next = writeWritingMaterial(next, { action: "upsert", value: { id, source: source2, section: "general", purpose: "\u4ECE\u539F\u6709\u7A3F\u4EF6\u7D20\u6750\u5C5E\u6027\u5BFC\u5165\uFF1B\u7528\u9014\u5F85\u6574\u7406\u3002" } });
  }
  return next;
}

// src/ui/modals/writing-form-modal.ts
var import_obsidian14 = require("obsidian");
var WritingFormModal = class extends import_obsidian14.Modal {
  constructor() {
    super(...arguments);
    __publicField(this, "saving", false);
    __publicField(this, "disposed", false);
    __publicField(this, "error");
  }
  actions(label, submit) {
    this.error = this.contentEl.createDiv({ cls: "rw-form-error", attr: { role: "alert" } });
    const actions = this.contentEl.createDiv({ cls: "modal-button-container" });
    actions.createEl("button", { text: "\u53D6\u6D88" }).onclick = () => this.close();
    const save2 = actions.createEl("button", { text: label, cls: "mod-cta" });
    save2.dataset.action = "save";
    save2.onclick = async () => {
      if (this.saving) return;
      this.saving = true;
      this.error.setText("");
      const controls = Array.from(this.contentEl.querySelectorAll("input,textarea,select,button"));
      controls.forEach((c) => c.disabled = true);
      try {
        await submit();
        this.saving = false;
        if (!this.disposed) this.close();
      } catch (error) {
        if (!this.disposed) this.error.setText(error instanceof Error ? error.message : String(error));
      } finally {
        this.saving = false;
        controls.forEach((c) => c.disabled = false);
      }
    };
  }
  field(label) {
    const el = this.contentEl.createEl("label", { cls: "rw-form-field" });
    el.createSpan({ cls: "rw-form-label", text: label });
    return el;
  }
  close() {
    if (!this.saving) super.close();
  }
  onClose() {
    this.disposed = true;
    this.contentEl.empty();
  }
};

// src/ui/modals/writing-associate-modal.ts
var WritingAssociateModal = class extends WritingFormModal {
  constructor(app, candidates, submit) {
    super(app);
    this.candidates = candidates;
    this.submit = submit;
  }
  onOpen() {
    this.titleEl.setText("\u5173\u8054\u5DF2\u6709\u7A3F\u4EF6");
    this.contentEl.addClass("rw-modal-form");
    this.contentEl.createEl("p", { text: "\u4ECE\u5199\u4F5C\u76EE\u5F55\u9009\u62E9\u7B14\u8BB0\uFF1B\u4FDD\u7559\u6B63\u6587\u548C\u5DF2\u6709\u9879\u76EE\u5173\u8054\u3002\u672A\u5206\u7C7B\u7B14\u8BB0\u4F1A\u5728\u786E\u8BA4\u65F6\u8BBE\u4E3A\u7A3F\u4EF6\u3002" });
    const search = this.field("\u641C\u7D22\u5DF2\u6709\u7A3F\u4EF6").createEl("input", { cls: "rw-modal-control", type: "search", placeholder: "\u540D\u79F0\u6216\u8DEF\u5F84", attr: { "aria-label": "\u641C\u7D22\u5DF2\u6709\u7A3F\u4EF6" } });
    const list = this.contentEl.createDiv({ cls: "rw-association-results" });
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "\u5DF2\u6709\u7A3F\u4EF6");
    const selection = this.contentEl.createEl("p", { cls: "rw-form-description", attr: { role: "status" } });
    let selected;
    const render = () => {
      list.empty();
      const query = search.value.trim().toLocaleLowerCase();
      const candidates = this.candidates.filter((item) => `${item.title} ${item.path}`.toLocaleLowerCase().includes(query));
      for (const item of candidates.slice(0, 40)) {
        const row = list.createEl("label", { cls: "rw-association-option" });
        row.dataset.writingPath = item.path;
        const radio = row.createEl("input", { type: "radio" });
        radio.name = "existing-writing";
        radio.value = item.path;
        radio.checked = selected?.path === item.path;
        radio.disabled = item.associated;
        const body = row.createSpan();
        body.createEl("strong", { text: item.title });
        body.createEl("small", { text: item.path });
        body.createEl("small", { text: item.associated ? "\u5DF2\u5173\u8054\u5F53\u524D\u9879\u76EE" : item.needsType ? "\u672A\u5206\u7C7B\u7B14\u8BB0 \xB7 \u786E\u8BA4\u540E\u8BBE\u4E3A\u7A3F\u4EF6" : "\u5DF2\u6709\u7A3F\u4EF6" });
        radio.onchange = () => {
          selected = item;
          selection.setText(item.title + (item.needsType ? "\uFF1A\u786E\u8BA4\u5173\u8054\u65F6\u5C06\u8865\u4E0A type: writing\uFF0C\u6B63\u6587\u4FDD\u7559\u3002" : "\uFF1A\u6DFB\u52A0\u5230\u5F53\u524D\u9879\u76EE\uFF0C\u4FDD\u7559\u5DF2\u6709\u9879\u76EE\u5173\u8054\u3002"));
        };
      }
      if (!candidates.length) list.createEl("p", { cls: "rw-muted", text: this.candidates.length ? "\u6CA1\u6709\u5339\u914D\u7684\u7A3F\u4EF6\uFF1B\u5C1D\u8BD5\u5176\u4ED6\u540D\u79F0\u3002" : "\u5199\u4F5C\u76EE\u5F55\u6CA1\u6709\u53EF\u9009\u7B14\u8BB0\u3002\u53EF\u5148\u521B\u5EFA\u7A3F\u4EF6\uFF0C\u6216\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u8C03\u6574\u5199\u4F5C\u76EE\u5F55\u3002" });
      if (candidates.length > 40) list.createEl("small", { cls: "rw-muted", text: "\u8F93\u5165\u66F4\u591A\u5173\u952E\u8BCD\u7F29\u5C0F\u8303\u56F4\u3002" });
    };
    search.oninput = render;
    render();
    this.actions("\u5173\u8054\u7A3F\u4EF6", async () => {
      if (!selected || selected.associated) throw new Error("\u8BF7\u9009\u62E9\u4E00\u7BC7\u5C1A\u672A\u5173\u8054\u7684\u7B14\u8BB0\u3002");
      await this.submit(selected.path);
    });
  }
};

// src/ui/modals/writing-create-modal.ts
var WritingCreateModal = class extends WritingFormModal {
  constructor(app, directories, submit) {
    super(app);
    this.directories = directories;
    this.submit = submit;
  }
  onOpen() {
    this.titleEl.setText("\u65B0\u5EFA\u7A3F\u4EF6");
    this.contentEl.addClass("rw-modal-form");
    const title = this.field("\u7A3F\u4EF6\u540D\u79F0").createEl("input", { cls: "rw-modal-control" });
    title.name = "title";
    const directory = this.field("\u4FDD\u5B58\u76EE\u5F55").createEl("select", { cls: "rw-modal-control" });
    directory.name = "directory";
    this.directories.forEach((value) => directory.createEl("option", { value, text: value }));
    const kind = this.field("\u7A3F\u4EF6\u7C7B\u578B").createEl("select", { cls: "rw-modal-control" });
    kind.name = "kind";
    for (const [value, text] of [["paper", "\u8BBA\u6587"], ["proposal", "\u7814\u7A76\u63D0\u6848"], ["survey", "\u7EFC\u8FF0"], ["report", "\u62A5\u544A"]]) kind.createEl("option", { value, text });
    this.actions("\u521B\u5EFA\u7A3F\u4EF6", () => this.submit({ title: title.value, directory: directory.value, kind: kind.value }));
  }
};

// src/ui/modals/writing-init-modal.ts
var WritingInitModal = class extends WritingFormModal {
  constructor(app, plan, submit) {
    super(app);
    this.plan = plan;
    this.submit = submit;
  }
  onOpen() {
    this.titleEl.setText("\u542F\u7528\u5199\u4F5C\u7EC3\u4E60 \xB7 \u9884\u89C8");
    this.contentEl.addClass("rw-modal-form");
    this.contentEl.createEl("p", { text: "\u4FDD\u7559\u73B0\u6709\u6B63\u6587\uFF0C\u53EA\u6DFB\u52A0\u4EE5\u4E0B\u7F3A\u5931\u7684\u7EC3\u4E60\u7ED3\u6784\u3002" });
    const list = this.contentEl.createEl("ul");
    this.plan.additions.forEach((text) => list.createEl("li", { text }));
    const detail = this.contentEl.createEl("details");
    detail.createEl("summary", { text: "\u67E5\u770B\u542F\u7528\u540E\u7684\u5168\u6587" });
    detail.createEl("pre", { cls: "rw-writing-preview", text: this.plan.content });
    this.actions("\u786E\u8BA4\u542F\u7528", this.submit);
  }
};

// src/ui/writing-sources.ts
function parts(link) {
  const m = /^\[\[([^\]\r\n|]+)(?:\|[^\]\r\n]*)?\]\]$/.exec(link.trim());
  if (!m) return void 0;
  const [target, ...anchor] = m[1].split("#");
  return { target, subpath: anchor.length ? anchor.join("#") : void 0 };
}
function resolveWritingSource(link, candidates, writingPath = "") {
  const p = parts(link);
  if (!p || !p.target || p.target.startsWith("/") || p.target.includes("\\") || !writingPath && p.target.split("/").includes("..")) return { status: "missing" };
  let target = p.target.replace(/\.md$/, "");
  if (target.startsWith("./") || target.startsWith("../")) {
    const path = writingPath.split("/").slice(0, -1);
    for (const part of target.split("/")) {
      if (part === "..") {
        if (!path.length) return { status: "missing" };
        path.pop();
      } else if (part !== ".") path.push(part);
    }
    target = path.join("/");
  }
  const exact = candidates.filter((f) => f.path.replace(/\.md$/, "") === target);
  const matches = exact.length ? exact : candidates.filter((f) => f.path.split("/").pop()?.replace(/\.md$/, "") === target);
  if (matches.length !== 1) return { status: matches.length ? "ambiguous" : "missing" };
  return { status: "resolved", path: matches[0].path, subpath: p.subpath };
}
async function loadWritingSourceTargets(app, path) {
  const file = app.vault.getFileByPath(path);
  if (!file) throw new Error("\u7D20\u6750\u7B14\u8BB0\u5DF2\u4E0D\u5B58\u5728\u3002");
  const raw = await app.vault.read(file), base = path.replace(/\.md$/, "");
  const targets = [{ link: "[[" + base + "]]", label: "\u6574\u7BC7\u7B14\u8BB0" }];
  for (const row of scanMarkdownLines(raw)) {
    const h = markdownHeading(row);
    if (h) targets.push({ link: "[[" + base + "#" + markdownHeadingText(h) + "]]", label: markdownHeadingText(h) });
    const b = row.plain ? /(?:^|\s)\^([A-Za-z0-9-]+)\s*$/.exec(row.text) : null;
    if (b) targets.push({ link: "[[" + base + "#^" + b[1] + "]]", label: row.text.replace(/\s*\^[\w-]+\s*$/, "").trim() || "^" + b[1] });
  }
  return targets;
}
async function openWritingSource(app, source2, writingPath) {
  let resolution = resolveWritingSource(source2, app.vault.getMarkdownFiles(), writingPath);
  if (resolution.status === "missing") {
    const p = parts(source2);
    const f = p && app.metadataCache?.getFirstLinkpathDest?.(p.target, writingPath);
    if (f) resolution = { status: "resolved", path: f.path, subpath: p.subpath };
  }
  if (resolution.status !== "resolved" || !resolution.path) throw new Error(resolution.status === "ambiguous" ? "\u7D20\u6750\u94FE\u63A5\u4E0D\u552F\u4E00\uFF0C\u8BF7\u9009\u62E9\u5B8C\u6574\u8DEF\u5F84\u3002" : "\u7D20\u6750\u7B14\u8BB0\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u4FEE\u590D\u94FE\u63A5\u3002");
  if (resolution.subpath) {
    const targets = await loadWritingSourceTargets(app, resolution.path);
    const key = "[[" + resolution.path.replace(/\.md$/, "") + "#" + resolution.subpath + "]]";
    if (targets.filter((t) => t.link === key).length !== 1) throw new Error("\u7D20\u6750\u6BB5\u843D\u5DF2\u4E0D\u5B58\u5728\u6216\u4E0D\u552F\u4E00\uFF0C\u8BF7\u4FEE\u590D\u94FE\u63A5\u3002");
  }
  await app.workspace.openLinkText(resolution.path.replace(/\.md$/, "") + (resolution.subpath ? "#" + resolution.subpath : ""), writingPath, true);
}

// src/ui/modals/writing-material-modal.ts
var WritingMaterialModal = class extends WritingFormModal {
  constructor(app, initial, submit, writingPath = "") {
    super(app);
    this.initial = initial;
    this.submit = submit;
    this.writingPath = writingPath;
  }
  onOpen() {
    this.titleEl.setText(this.initial ? "\u7F16\u8F91\u7D20\u6750\u5173\u8054" : "\u6DFB\u52A0\u5199\u4F5C\u7D20\u6750");
    this.contentEl.addClass("rw-modal-form");
    const source2 = this.field("\u6765\u6E90\u94FE\u63A5").createEl("input", { cls: "rw-modal-control", placeholder: "[[\u8DEF\u5F84/\u7B14\u8BB0#\u6807\u9898]] \u6216 [[\u8DEF\u5F84/\u7B14\u8BB0#^\u8BB0\u5F55ID]]" });
    source2.name = "source";
    source2.value = this.initial?.source ?? "";
    const search = this.field("\u67E5\u627E\u5DF2\u6709\u7B14\u8BB0").createEl("input", { cls: "rw-modal-control", placeholder: "\u8F93\u5165\u540D\u79F0\u6216\u8DEF\u5F84" });
    search.name = "search";
    const results = this.contentEl.createDiv({ cls: "rw-writing-source-results" });
    const anchors = this.field("\u9009\u53D6\u6BB5\u843D\uFF08\u53EF\u9009\uFF09").createEl("select", { cls: "rw-modal-control" });
    anchors.name = "anchor";
    anchors.createEl("option", { text: "\u5148\u9009\u62E9\u6765\u6E90\u7B14\u8BB0", value: "" });
    let generation = 0;
    const files = this.app.vault.getMarkdownFiles();
    const choose = async (path) => {
      const current = ++generation;
      source2.value = "[[" + path.replace(/\.md$/, "") + "]]";
      results.empty();
      anchors.empty();
      try {
        const targets = await loadWritingSourceTargets(this.app, path);
        if (this.disposed || current !== generation) return;
        targets.forEach((t) => anchors.createEl("option", { value: t.link, text: t.label }));
      } catch (error) {
        if (!this.disposed && current === generation) anchors.createEl("option", { text: String(error), value: "" });
      }
    };
    search.oninput = () => {
      results.empty();
      const q = search.value.trim().toLocaleLowerCase();
      if (!q) return;
      files.filter((f) => f.path.toLocaleLowerCase().includes(q)).slice(0, 20).forEach((file) => {
        const b = results.createEl("button", { cls: "rw-button", text: file.path });
        b.onclick = () => void choose(file.path);
      });
    };
    anchors.onchange = () => {
      if (anchors.value) source2.value = anchors.value;
    };
    const section = this.field("\u7528\u4E8E\u54EA\u4E2A\u7AE0\u8282").createEl("select", { cls: "rw-modal-control" });
    section.name = "section";
    for (const value of ["general", ...WRITING_SECTIONS]) section.createEl("option", { value, text: value === "general" ? "\u672A\u5F52\u4F4D" : value });
    section.value = this.initial?.section ?? "general";
    const purpose = this.field("\u652F\u6301\u3001\u8D28\u7591\u6216\u542F\u53D1\u4EC0\u4E48\u4E3B\u5F20").createEl("textarea", { cls: "rw-modal-textarea" });
    purpose.name = "purpose";
    purpose.rows = 3;
    purpose.value = this.initial?.purpose ?? "";
    this.actions("\u4FDD\u5B58", async () => {
      const resolution = resolveWritingSource(source2.value.trim(), this.app.vault.getMarkdownFiles(), this.writingPath);
      if (resolution.status !== "resolved") throw new Error("\u6765\u6E90\u4E0D\u5B58\u5728\u6216\u4E0D\u552F\u4E00\uFF0C\u8BF7\u9009\u62E9\u5B8C\u6574\u7B14\u8BB0\u8DEF\u5F84\u3002");
      const targets = await loadWritingSourceTargets(this.app, resolution.path);
      if (resolution.subpath && targets.filter((t) => t.link === "[[" + resolution.path.replace(/\.md$/, "") + "#" + resolution.subpath + "]]").length !== 1) throw new Error("\u6765\u6E90\u6BB5\u843D\u4E0D\u5B58\u5728\u6216\u4E0D\u552F\u4E00\u3002");
      const suffix = source2.value.trim().match(/\|[^\]]*\]\]$/)?.[0] ?? "]]";
      await this.submit({ id: this.initial?.id ?? globalThis.crypto.randomUUID(), source: "[[" + resolution.path.replace(/\.md$/, "") + (resolution.subpath ? "#" + resolution.subpath : "") + suffix, section: section.value, purpose: purpose.value.trim() });
    });
  }
};

// src/ui/writing-writes.ts
function check(path, scope) {
  validateMarkdownPath(path);
  if (path.startsWith("/") || path.includes("\\") || path.split("/").some((p) => p === ".") || !isPathInDirectories(path, scope.writingDirectories) || scope.templatePaths.includes(path)) throw new Error("\u7A3F\u4EF6\u5DF2\u79BB\u5F00\u914D\u7F6E\u8303\u56F4\u6216\u5C5E\u4E8E\u6A21\u677F\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u3002");
}
function patchYaml(raw, patch, allowCreate = false) {
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(raw);
  if (!m) {
    if (!allowCreate || /^---[ \t]*(?:\r?\n|$)/.test(raw)) throw new Error("\u7A3F\u4EF6\u7F3A\u5C11\u6709\u6548 YAML\u3002");
    const eol2 = raw.includes("\r\n") ? "\r\n" : "\n";
    return "---" + eol2 + stringify3(patch).trimEnd().replace(/\r?\n/g, eol2) + eol2 + "---" + eol2 + raw;
  }
  const doc = parseDocument(m[1]);
  if (doc.errors.length || doc.toJS() != null && (typeof doc.toJS() !== "object" || Array.isArray(doc.toJS()))) throw new Error("\u7A3F\u4EF6 YAML \u65E0\u6548\u3002");
  for (const [k, v] of Object.entries(patch)) if (v !== void 0) doc.set(k, v);
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  return "---" + eol + String(doc).replace(/\r?\n/g, eol).trimEnd() + eol + "---" + eol + raw.slice(m[0].length);
}
async function saveWritingChange(app, path, expectedHash, change, scope) {
  check(path, scope);
  const file = app.vault.getFileByPath(path);
  if (!file) throw new Error("\u627E\u4E0D\u5230\u7A3F\u4EF6\u3002");
  let nextHash = expectedHash, changed = false;
  if (change.kind === "associate") {
    validateMarkdownPath(change.projectPath);
    const p = app.vault.getFileByPath(change.projectPath);
    if (!p || parseNote({ path: p.path, content: await app.vault.read(p) }).frontmatter.type !== "project") throw new Error("\u9879\u76EE\u5DF2\u4E0D\u5B58\u5728\u3002");
  }
  await app.vault.process(file, (raw) => {
    check(path, scope);
    if (file.path !== path) throw new Error("\u7A3F\u4EF6\u5DF2\u79FB\u52A8\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u3002");
    assertExpectedHash(raw, expectedHash);
    const fm = parseNote({ path, content: raw }).frontmatter;
    const untyped = fm.type == null || typeof fm.type === "string" && !fm.type.trim();
    if (fm.type !== "writing" && !(change.kind === "associate" && change.adopt && untyped)) throw new Error("\u6587\u4EF6\u5DF2\u4E0D\u662F\u7A3F\u4EF6\u3002");
    let next = raw;
    switch (change.kind) {
      case "import-materials":
        next = importWritingMaterials(raw);
        break;
      case "initialize":
        next = planWritingInitialization(raw).content;
        break;
      case "summary":
        if (change.patch.stage && !WRITING_STAGES.includes(change.patch.stage)) throw new Error("\u5199\u4F5C\u9636\u6BB5\u65E0\u6548\u3002");
        next = patchYaml(raw, { central_claim: change.patch.centralClaim, audience: change.patch.audience, writing_stage: change.patch.stage });
        break;
      case "argument":
        next = writeWritingArgument(raw, change.patch);
        break;
      case "practice":
        next = writeWritingPractice(raw, change.section, change.patch);
        break;
      case "material":
        next = writeWritingMaterial(raw, change.change);
        break;
      case "associate": {
        const link = "[[" + change.projectPath.replace(/\.md$/, "") + "]]";
        const existing = [...stringLinks(fm.project), ...stringLinks(fm.projects)];
        next = patchYaml(raw, { ...untyped ? { type: "writing" } : {}, projects: [.../* @__PURE__ */ new Set([...existing, link])] }, change.adopt);
        break;
      }
    }
    changed = next !== raw;
    nextHash = sha256(next);
    return next;
  });
  return { path, changed, oldHash: expectedHash, newHash: nextHash };
}
async function createWritingNote(app, input, scope) {
  const title = input.title.trim();
  if (!title || title === "." || title === ".." || /[\\/:*?"<>|\[\]#\r\n]/.test(title)) throw new Error("\u7A3F\u4EF6\u540D\u79F0\u65E0\u6548\uFF0C\u8BF7\u4F7F\u7528\u666E\u901A\u6587\u4EF6\u540D\u3002");
  if (!scope.writingDirectories.includes(input.directory)) throw new Error("\u8BF7\u9009\u62E9\u5DF2\u914D\u7F6E\u7684\u5199\u4F5C\u76EE\u5F55\u3002");
  const folder = app.vault.getAbstractFileByPath(input.directory);
  if (!folder || !("children" in folder)) throw new Error("\u5199\u4F5C\u76EE\u5F55\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5148\u521B\u5EFA\u76EE\u5F55\u3002");
  const path = input.directory + "/" + title + ".md";
  check(path, scope);
  if (app.vault.getAbstractFileByPath(path)) throw new Error("\u7A3F\u4EF6\u5DF2\u5B58\u5728\uFF0C\u8BF7\u4F7F\u7528\u5176\u4ED6\u540D\u79F0\u3002");
  validateMarkdownPath(input.projectPath);
  const project = app.vault.getFileByPath(input.projectPath);
  if (!project || parseNote({ path: project.path, content: await app.vault.read(project) }).frontmatter.type !== "project") throw new Error("\u9879\u76EE\u5DF2\u4E0D\u5B58\u5728\u3002");
  if (!["paper", "proposal", "survey", "report"].includes(input.kind)) throw new Error("\u7A3F\u4EF6\u7C7B\u578B\u65E0\u6548\u3002");
  await app.vault.create(path, "---\n" + stringify3({ type: "writing", title, kind: input.kind, status: "draft", tags: ["research"], project: "[[" + input.projectPath.replace(/\.md$/, "") + "]]" }).trimEnd() + "\n---\n# " + title + "\n");
  return path;
}

// src/ui/writing-controller.ts
var WritingController = class {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    __publicField(this, "dialogs", /* @__PURE__ */ new Set());
    __publicField(this, "disposed", false);
  }
  show(modal) {
    if (this.disposed) return;
    this.dialogs.add(modal);
    const closed = modal.onClose.bind(modal);
    modal.onClose = () => {
      closed();
      this.dialogs.delete(modal);
    };
    modal.open();
  }
  dispose() {
    this.disposed = true;
    this.dialogs.forEach((m) => m.close());
    this.dialogs.clear();
  }
  async read(path) {
    const scope = this.options.scope();
    if (!isPathInDirectories(path, scope.writingDirectories) || scope.templatePaths.includes(path)) throw new Error("\u7A3F\u4EF6\u5DF2\u79BB\u5F00\u5199\u4F5C\u76EE\u5F55\u3002");
    const file = this.app.vault.getFileByPath(path);
    if (!file) throw new Error("\u7A3F\u4EF6\u5DF2\u4E0D\u5B58\u5728\u3002");
    const content = await this.app.vault.read(file);
    if (parseNote({ path, content }).frontmatter.type !== "writing") throw new Error("\u6587\u4EF6\u5DF2\u4E0D\u662F\u7A3F\u4EF6\u3002");
    return { file, content, hash: sha256(content), snapshot: readWritingLab({ path, content }) };
  }
  async save(path, hash, change) {
    if (this.disposed) throw new Error("\u5199\u4F5C\u5DE5\u4F5C\u533A\u5DF2\u5173\u95ED\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u3002");
    await saveWritingChange(this.app, path, hash, change, this.options.scope());
    await this.options.saved(path);
  }
  create() {
    const projectPath = this.options.projectPath();
    this.show(new WritingCreateModal(this.app, this.options.scope().writingDirectories, async (input) => {
      if (this.disposed) throw new Error("\u5DE5\u4F5C\u533A\u5DF2\u5173\u95ED\u3002");
      const path = await createWritingNote(this.app, { ...input, projectPath }, this.options.scope());
      await this.options.saved(path);
    }));
  }
  async associate() {
    const projectPath = this.options.projectPath(), scope = this.options.scope(), files = this.options.files();
    const candidates = files.flatMap((file) => {
      if (!isPathInDirectories(file.path, scope.writingDirectories) || scope.templatePaths.includes(file.path)) return [];
      try {
        const note = parseNote(file), fm = note.frontmatter;
        const needsType = fm.type == null || typeof fm.type === "string" && !fm.type.trim();
        if (!needsType && fm.type !== "writing" || fm.archived === true || fm.archived === "true" || fm.status === "archived") return [];
        return [{
          path: file.path,
          title: titleFor(note),
          needsType,
          hash: sha256(file.content),
          associated: [...stringLinks(fm.project), ...stringLinks(fm.projects)].some((link) => resolveAssociationPath(link, files) === projectPath)
        }];
      } catch {
        return [];
      }
    }).sort((a, b) => a.title.localeCompare(b.title));
    this.show(new WritingAssociateModal(this.app, candidates, async (path) => {
      const candidate = candidates.find((item) => item.path === path);
      if (!candidate || candidate.associated) throw new Error("\u8BF7\u9009\u62E9\u5C1A\u672A\u5173\u8054\u7684\u7A3F\u4EF6\u3002");
      await this.save(path, candidate.hash, { kind: "associate", projectPath, adopt: candidate.needsType });
    }));
  }
  async initialize(path) {
    const current = await this.read(path);
    const plan = planWritingInitialization(current.content);
    this.show(new WritingInitModal(this.app, plan, () => this.save(path, current.hash, { kind: "initialize" })));
  }
  async importMaterials(path) {
    const current = await this.read(path);
    const content = importWritingMaterials(current.content);
    this.show(new WritingInitModal(this.app, { content, additions: ["\u5C06\u539F\u6709\u7D20\u6750\u5173\u8054\u52A0\u5165 Materials\uFF1B\u539F\u5C5E\u6027\u548C\u6765\u6E90\u7B14\u8BB0\u5747\u4FDD\u7559\u3002"], changed: content !== current.content }, () => this.save(path, current.hash, { kind: "import-materials" })));
  }
  async editSummary(path) {
    const current = await this.read(path), s = current.snapshot;
    this.show(new ResearchTextModal(this.app, "\u8BBA\u6587\u4E3B\u5F20\u4E0E\u8BFB\u8005", [
      { key: "centralClaim", label: "\u5019\u9009\u4E3B\u5F20", description: "\u51C6\u5907\u8BBA\u8BC1\u4EC0\u4E48\uFF1F\u5C1A\u672A\u9A8C\u8BC1\u7684\u5224\u65AD\u4FDD\u6301\u4E3A\u5047\u8BBE\u3002", value: s.centralClaim },
      { key: "audience", label: "\u8BFB\u8005", description: "\u8BFB\u8005\u9700\u8981\u88AB\u8BF4\u670D\u6216\u7406\u89E3\u4EC0\u4E48\uFF1F", value: s.audience },
      { key: "stage", label: "\u5F53\u524D\u5199\u4F5C\u9636\u6BB5", description: WRITING_STAGES.join(" / "), value: s.stage ?? "framing" }
    ], async (values) => {
      if (!WRITING_STAGES.includes(values.stage)) throw new Error("\u8BF7\u9009\u62E9\u6709\u6548\u5199\u4F5C\u9636\u6BB5\u3002");
      await this.save(path, current.hash, { kind: "summary", patch: { ...values, stage: values.stage } });
    }));
  }
  async editArgument(path) {
    const current = await this.read(path);
    this.show(new ResearchTextModal(this.app, "\u8BBA\u8BC1\u4E3B\u7EBF", [
      { key: "supportingClaims", label: "\u652F\u6491\u4E3B\u5F20", description: "\u54EA\u4E9B\u8F83\u5C0F\u7684\u547D\u9898\u5171\u540C\u652F\u6301\u6838\u5FC3\u4E3B\u5F20\uFF1F", value: current.snapshot.argument.supportingClaims },
      { key: "evidenceGaps", label: "\u8BC1\u636E\u7F3A\u53E3", description: "\u8FD8\u7F3A\u5C11\u4EC0\u4E48\u8BC1\u636E\uFF1F\u54EA\u4E9B\u66FF\u4EE3\u89E3\u91CA\u672A\u6392\u9664\uFF1F", value: current.snapshot.argument.evidenceGaps }
    ], (values) => this.save(path, current.hash, { kind: "argument", patch: values })));
  }
  async material(path, initial) {
    const current = await this.read(path);
    const fresh = initial ? current.snapshot.materials.find((item) => item.id === initial.id) : void 0;
    if (initial && !fresh) throw new Error("\u7D20\u6750\u5173\u8054\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u3002");
    this.show(new WritingMaterialModal(this.app, fresh, (value) => this.save(path, current.hash, { kind: "material", change: { action: "upsert", value } }), path));
  }
  async removeMaterial(path, id) {
    const current = await this.read(path);
    class Remove extends WritingFormModal {
      constructor(app, submit) {
        super(app);
        this.submit = submit;
      }
      onOpen() {
        this.titleEl.setText("\u79FB\u9664\u7D20\u6750\u5173\u8054");
        this.contentEl.createEl("p", { text: "\u53EA\u4ECE\u5F53\u524D\u7A3F\u4EF6\u79FB\u9664\u5173\u8054\uFF0C\u539F\u59CB\u7B14\u8BB0\u7EE7\u7EED\u4FDD\u7559\u3002" });
        this.actions("\u79FB\u9664\u5173\u8054", this.submit);
      }
    }
    this.show(new Remove(this.app, () => this.save(path, current.hash, { kind: "material", change: { action: "remove", id } })));
  }
  async open(path, region) {
    const current = await this.read(path);
    let line = region ? current.snapshot.regionLines[region] : void 0;
    if (region === "manuscript") {
      const row = scanMarkdownLines(current.content).find((row2) => {
        const h = markdownHeading(row2);
        return h && ["Introduction", "\u6B63\u6587"].includes(markdownHeadingText(h));
      });
      if (row) line = row.line;
    }
    if (region && line === void 0) throw new Error("\u5199\u4F5C\u533A\u5757\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5728\u539F\u6587\u6574\u7406\u6216\u542F\u7528\u7EC3\u4E60\u3002");
    await this.app.workspace.getLeaf("tab").openFile(current.file, line === void 0 ? void 0 : { eState: { line } });
  }
  async source(path, link) {
    await openWritingSource(this.app, link, path);
  }
};

// src/model/writing-index.ts
function buildWritingIndex(files, options) {
  return files.filter((f) => isPathInDirectories(f.path, options.writingDirectories)).flatMap((file) => {
    try {
      const fm = parseNote(file).frontmatter;
      if (fm.type !== "writing" || fm.archived === true || fm.status === "archived") return [];
      if (![...stringLinks(fm.project), ...stringLinks(fm.projects)].some((link) => resolveAssociationPath(link, files) === options.projectPath)) return [];
      return [readWritingLab(file)];
    } catch {
      return [];
    }
  }).sort((a, b) => a.title.localeCompare(b.title));
}

// src/ui/research-context-store.ts
function researchContextFromFiles(files, settings, projectPath, problemPath) {
  const scope = resolveDataScope(settings), plans = /* @__PURE__ */ new Map();
  for (const file of files) if (isPathInDirectories(file.path, scope.problemDirectories)) plans.set(file.path, readValidationPlan(file.content));
  const project = projectPath ? files.find((file) => file.path === projectPath && parseNote(file).frontmatter.type === "project") : void 0;
  const snapshot = project ? buildProjectSnapshot(files, project.path, { ...scope, progressHeading: settings.progressHeading, includeArchived: true }) : void 0;
  return { records: snapshot?.records ?? projectProgressRecords(files, "", problemPath ? [problemPath] : [], { ...scope, progressHeading: settings.progressHeading, allRecords: !problemPath }), plans, snapshot };
}
var ResearchContextStore = class {
  constructor(app, settings, isTemplate) {
    this.app = app;
    this.settings = settings;
    this.isTemplate = isTemplate;
    __publicField(this, "cache", new ScopedFileCache());
    __publicField(this, "dirty", /* @__PURE__ */ new Set());
    __publicField(this, "refs", []);
    __publicField(this, "disposed", false);
    __publicField(this, "loading");
  }
  roots() {
    const value = this.settings();
    return [...value.projectDirectories, ...value.problemDirectories, ...value.recordDirectories];
  }
  watch() {
    if (this.refs.length || this.disposed) return;
    const changed = (path) => {
      if (!this.isTemplate(path) && (isPathInDirectories(path, this.roots()) || this.roots().some((root) => root.startsWith(path + "/")))) this.dirty.add(path);
    };
    this.refs = [this.app.vault.on("modify", (file) => changed(file.path)), this.app.vault.on("create", (file) => changed(file.path)), this.app.vault.on("delete", (file) => changed(file.path)), this.app.vault.on("rename", (file, old) => {
      changed(old);
      changed(file.path);
    })];
  }
  async files() {
    if (this.disposed) return [];
    this.watch();
    if (this.loading) {
      await this.loading;
      return this.files();
    }
    const paths = this.app.vault.getMarkdownFiles().filter((file) => !this.isTemplate(file.path) && isPathInDirectories(file.path, this.roots()));
    const forced = new Set(this.dirty);
    this.dirty.clear();
    const task = this.cache.load(paths, (file) => this.app.vault.read(file), forced, () => !this.disposed);
    this.loading = task;
    try {
      return await task;
    } finally {
      if (this.loading === task) this.loading = void 0;
    }
  }
  async load(projectPath, problemPath) {
    return researchContextFromFiles(await this.files(), this.settings(), projectPath, problemPath);
  }
  invalidate(path) {
    this.dirty.add(path);
  }
  dispose() {
    this.disposed = true;
    this.refs.splice(0).forEach((ref) => this.app.vault.offref?.(ref));
    this.dirty.clear();
  }
};

// src/ui/workbench-view.ts
var VIEW_TYPE_RESEARCH_WORKBENCH = "research-workbench";
var ResearchWorkbenchView = class extends import_obsidian15.ItemView {
  constructor(leaf, dataScope = {}, columnStorage = {}) {
    super(leaf);
    this.columnStorage = columnStorage;
    __publicField(this, "writingController");
    __publicField(this, "dataScope");
    __publicField(this, "captureDirectories");
    __publicField(this, "inputFallback");
    __publicField(this, "columnPreferences");
    __publicField(this, "templatePaths");
    __publicField(this, "progressHeading", "Research");
    __publicField(this, "progressTemplatePath", "");
    __publicField(this, "panelCleanup");
    __publicField(this, "researchContext");
    __publicField(this, "columnController");
    __publicField(this, "columnRoot");
    __publicField(this, "snapshot", null);
    __publicField(this, "cachedFiles", null);
    __publicField(this, "cachedProjects", []);
    __publicField(this, "cachedEvents", []);
    __publicField(this, "inbox", []);
    __publicField(this, "fileCache", new ScopedFileCache());
    __publicField(this, "dirtyPaths", /* @__PURE__ */ new Set());
    __publicField(this, "refreshTask", null);
    __publicField(this, "refreshPending", false);
    __publicField(this, "refreshScheduler", null);
    __publicField(this, "queryRenderTimer");
    __publicField(this, "closePropertyEditor");
    __publicField(this, "disposed", false);
    __publicField(this, "opened", false);
    __publicField(this, "lifecycleVersion", 0);
    __publicField(this, "renderPending", false);
    __publicField(this, "eventDisposers", []);
    __publicField(this, "workbenchLeaf");
    __publicField(this, "navigation", true);
    __publicField(this, "pageHistory", new WorkbenchNavigation());
    __publicField(this, "projectPath", "");
    __publicField(this, "state", { ...DEFAULT_WORKBENCH_STATE, projectPath: this.projectPath });
    this.workbenchLeaf = leaf;
    this.captureDirectories = normalizeCaptureDirectories(dataScope.captureDirectories);
    this.inputFallback = dataScope.inputDirectories ?? [];
    this.dataScope = { ...resolveDataScope(dataScope), inputDirectories: effectiveInputDirectories(this.captureDirectories, this.inputFallback) };
    this.columnPreferences = normalizeColumnPreferences(columnStorage.preferences);
    this.templatePaths = normalizeTemplatePaths(columnStorage.templatePaths);
    this.progressHeading = columnStorage.progressHeading ?? "Research";
    this.progressTemplatePath = columnStorage.progressTemplatePath ?? "";
  }
  getViewType() {
    return VIEW_TYPE_RESEARCH_WORKBENCH;
  }
  getDisplayText() {
    return "Project Workbench";
  }
  getIcon() {
    return "layout-dashboard";
  }
  getState() {
    return { ...this.location().state, scrollTop: this.contentEl.scrollTop };
  }
  async setState(value, result) {
    const current = this.location();
    const next = restoreWorkbenchLocation(value, current);
    if (JSON.stringify(current) === JSON.stringify(next)) {
      result.history = false;
      await super.setState(value, result);
      return;
    }
    result.history = this.pageHistory.visit(current, next);
    const rebuild = next.state.projectPath !== this.projectPath || next.state.includeArchived !== this.state.includeArchived;
    this.closePropertyEditor?.();
    if (this.queryRenderTimer !== void 0) clearTimeout(this.queryRenderTimer);
    this.queryRenderTimer = void 0;
    this.state = next.state;
    this.projectPath = next.state.projectPath;
    if (rebuild) this.rebuildCachedSnapshot();
    this.renderCurrent();
    this.contentEl.scrollTop = next.scrollTop;
    await super.setState(value, result);
  }
  location() {
    return { state: JSON.parse(JSON.stringify(this.state)), scrollTop: this.contentEl.scrollTop };
  }
  navigate(patch) {
    this.navigateTo({ state: { ...this.state, ...patch }, scrollTop: 0 });
  }
  navigateTo(location) {
    if (!location) return;
    const state = { ...location.state, scrollTop: location.scrollTop };
    const task = typeof this.workbenchLeaf.setViewState === "function" ? this.workbenchLeaf.setViewState({ type: VIEW_TYPE_RESEARCH_WORKBENCH, state }) : this.setState(state, { history: false });
    void task.catch((error) => new import_obsidian15.Notice("\u65E0\u6CD5\u5207\u6362\u5DE5\u4F5C\u53F0\u9875\u9762\uFF1A" + String(error)));
  }
  async onOpen() {
    if (this.opened) return;
    this.opened = true;
    this.disposed = false;
    this.lifecycleVersion++;
    this.refreshScheduler = createRefreshScheduler(() => {
      if (this.dirtyPaths.size && this.isViewVisible()) void this.refresh();
    });
    const changed = (path) => {
      if (this.disposed) return;
      if (this.isTemplatePath(path)) return;
      const directories = allDataDirectories(this.dataScope);
      if (isPathInDirectories(path, directories) || directories.some((directory) => directory.startsWith(`${path}/`))) {
        this.dirtyPaths.add(path);
        this.refreshScheduler?.request();
      }
    };
    this.watch(this.app.vault.on("modify", (file) => {
      if (file.path.endsWith(".md")) changed(file.path);
    }), this.app.vault);
    this.watch(this.app.vault.on("create", (file) => changed(file.path)), this.app.vault);
    this.watch(this.app.vault.on("delete", (file) => changed(file.path)), this.app.vault);
    this.watch(this.app.vault.on("rename", (file, oldPath) => {
      changed(oldPath);
      changed(file.path);
    }), this.app.vault);
    const catchUp = () => {
      if (this.disposed || this.refreshTask || !this.dirtyPaths.size && !this.renderPending || !this.isViewVisible()) return;
      void this.refresh();
    };
    if (typeof this.app.workspace?.on === "function") {
      this.watch(this.app.workspace.on("active-leaf-change", (leaf) => {
        if (leaf === this.workbenchLeaf) catchUp();
      }), this.app.workspace);
      this.watch(this.app.workspace.on("layout-change", catchUp), this.app.workspace);
    }
    const doc = this.contentEl?.ownerDocument;
    if (doc) {
      doc.addEventListener("visibilitychange", catchUp);
      this.eventDisposers.push(() => doc.removeEventListener("visibilitychange", catchUp));
    }
    await this.refresh();
  }
  watch(ref, source2) {
    this.eventDisposers.push(() => source2.offref?.(ref));
  }
  isViewVisible() {
    const element = this.containerEl ?? this.contentEl;
    if (element?.ownerDocument?.hidden) return false;
    return typeof element?.isShown === "function" ? element.isShown() : true;
  }
  async onClose() {
    this.onunload();
  }
  onunload() {
    this.disposed = true;
    this.lifecycleVersion++;
    this.refreshTask = null;
    this.refreshPending = false;
    this.opened = false;
    this.eventDisposers.splice(0).forEach((dispose) => dispose());
    this.writingController?.dispose();
    this.writingController = void 0;
    this.panelCleanup?.();
    this.panelCleanup = void 0;
    this.researchContext?.dispose();
    this.researchContext = void 0;
    this.columnController?.dispose();
    this.columnController = void 0;
    this.columnRoot = void 0;
    this.refreshScheduler?.dispose();
    this.closePropertyEditor?.();
    if (this.queryRenderTimer !== void 0) clearTimeout(this.queryRenderTimer);
    this.queryRenderTimer = void 0;
  }
  setDataScope(dataScope) {
    this.captureDirectories = normalizeCaptureDirectories(dataScope.captureDirectories);
    this.inputFallback = dataScope.inputDirectories ?? [];
    const next = { ...resolveDataScope(dataScope), inputDirectories: effectiveInputDirectories(this.captureDirectories, this.inputFallback) };
    const signature = (scope) => JSON.stringify(Object.entries(scope).map(([key, roots]) => [key, [...roots].sort()]));
    const changed = signature(next) !== signature(this.dataScope);
    this.dataScope = next;
    if (changed) void this.refresh();
  }
  setColumnPreferences(value) {
    this.columnPreferences = normalizeColumnPreferences(value);
    this.columnController?.update(this.columnPreferences);
  }
  setTemplatePaths(value) {
    const next = normalizeTemplatePaths(value);
    const signature = (paths) => JSON.stringify([...new Set(Object.values(paths).filter((path) => path && isPathInDirectories(path, allDataDirectories(this.dataScope))))].sort());
    const changed = signature(next) !== signature(this.templatePaths);
    this.templatePaths = next;
    if (changed && this.opened && !this.disposed) void this.refresh();
  }
  setProgressHeading(value) {
    if (value === this.progressHeading) return;
    this.progressHeading = value;
    this.rebuildCachedSnapshot();
    this.renderCurrent();
  }
  setProgressTemplatePath(path) {
    if (path === this.progressTemplatePath) return;
    const changed = [path, this.progressTemplatePath].some((value) => value && isPathInDirectories(value, allDataDirectories(this.dataScope)));
    this.progressTemplatePath = path;
    if (changed && this.opened && !this.disposed) void this.refresh();
  }
  getProgressContext() {
    const focused = this.snapshot?.problems.filter((problem) => problem.focus) ?? [];
    return { projectPath: this.projectPath || void 0, problemPath: focused.length === 1 ? focused[0].path : void 0 };
  }
  async refreshProgressRecord(path) {
    await this.refreshAffected(path);
  }
  isTemplatePath(path) {
    return path === this.progressTemplatePath || Object.values(this.templatePaths).some((templatePath) => templatePath === path);
  }
  requireDirectory(key) {
    const directory = this.dataScope[key][0];
    const labels2 = { projectDirectories: "\u9879\u76EE", problemDirectories: "\u95EE\u9898", taskDirectories: "\u4EFB\u52A1", inputDirectories: "\u5F85\u8BA8\u8BBA\u8F93\u5165", recordDirectories: "\u8FDB\u5C55\u8BB0\u5F55", writingDirectories: "\u5199\u4F5C" };
    if (!directory) throw new Error(`\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u914D\u7F6E${labels2[key]}\u76EE\u5F55\u3002`);
    return directory;
  }
  async files(generation = this.lifecycleVersion) {
    const directories = allDataDirectories(this.dataScope);
    const files = this.app.vault.getMarkdownFiles().filter((file) => !this.isTemplatePath(file.path) && isPathInDirectories(file.path, directories));
    const forced = new Set(this.dirtyPaths);
    this.dirtyPaths.clear();
    return this.fileCache.load(files, (file) => this.app.vault.read(file), forced, () => !this.disposed && generation === this.lifecycleVersion);
  }
  async refresh() {
    if (this.disposed) return;
    if (this.refreshTask) {
      this.refreshPending = true;
      return this.refreshTask;
    }
    const generation = this.lifecycleVersion;
    const task = this.loadAndRender(generation);
    this.refreshTask = task;
    try {
      await task;
    } catch (error) {
      if (!this.disposed && generation === this.lifecycleVersion) new import_obsidian15.Notice(String(error));
    } finally {
      if (this.refreshTask === task) {
        this.refreshTask = null;
        if (!this.disposed && generation === this.lifecycleVersion && (this.dirtyPaths.size || this.refreshPending)) this.refreshScheduler?.request();
      }
    }
  }
  async loadAndRender(generation) {
    do {
      this.refreshPending = false;
      const files = await this.files(generation);
      if (this.disposed || generation !== this.lifecycleVersion) return;
      this.cachedFiles = files;
      if (!this.isViewVisible()) {
        this.renderPending = true;
        return;
      }
      const ready = await primeParsedNotes(files, () => !this.disposed && generation === this.lifecycleVersion && this.isViewVisible());
      if (!ready) {
        if (!this.disposed && generation === this.lifecycleVersion) this.renderPending = true;
        return;
      }
      this.rebuildCachedSnapshot();
      this.render();
    } while (!this.disposed && generation === this.lifecycleVersion && this.refreshPending);
  }
  async refreshAffected(...paths) {
    paths.forEach((path) => this.dirtyPaths.add(path));
    await this.refresh();
  }
  rebuildCachedSnapshot() {
    if (!this.cachedFiles) return;
    this.inbox = buildInboxIndex(this.cachedFiles, { inputDirectories: this.dataScope.inputDirectories, includeArchived: false });
    this.cachedProjects = buildProjectIndex(this.cachedFiles, { includeArchived: this.state.includeArchived, projectDirectories: this.dataScope.projectDirectories });
    if (!this.cachedProjects.length) {
      this.snapshot = null;
      this.cachedEvents = [];
      this.projectPath = "";
      this.state.projectPath = "";
      this.state.expandedNextSteps = [];
      return;
    }
    if (!this.cachedProjects.some((project) => project.path === this.projectPath)) {
      this.projectPath = this.cachedProjects[0].path;
      this.state.expandedNextSteps = [];
    }
    this.state.projectPath = this.projectPath;
    this.snapshot = buildProjectSnapshot(this.cachedFiles, this.projectPath, { includeArchived: this.state.includeArchived, ...this.dataScope, progressHeading: this.progressHeading });
    this.state.expandedNextSteps = this.state.expandedNextSteps.filter((path) => this.snapshot.problems.some((problem) => problem.path === path));
    this.cachedEvents = buildTimelineEvents(this.cachedFiles, this.snapshot, { recordDirectories: this.dataScope.recordDirectories });
  }
  getWritingController() {
    return this.writingController ?? (this.writingController = new WritingController(this.app, {
      scope: () => ({ writingDirectories: this.dataScope.writingDirectories, templatePaths: Object.values(this.templatePaths) }),
      projectPath: () => this.projectPath,
      files: () => this.cachedFiles ?? [],
      saved: async (path) => {
        this.state.writing = { selectedPath: path };
        await this.refreshAffected(path);
      }
    }));
  }
  async openWriting() {
    this.navigate({ panel: "writing" });
  }
  captureContext(context) {
    if (context?.problemPath) return { ...context, projectPath: context.projectPath ?? (this.snapshot?.problems.some((problem) => problem.path === context.problemPath) ? this.projectPath : void 0) };
    if (context) return context;
    if (this.state.panel === "inbox") {
      const association = this.state.inboxAssociation;
      return association?.kind === "project" ? { projectPath: association.path } : association ? this.captureContext({ problemPath: association.path }) : {};
    }
    return this.projectPath ? { projectPath: this.projectPath } : {};
  }
  candidates() {
    const files = this.cachedFiles ?? [];
    return {
      projects: buildProjectIndex(files, { includeArchived: true, projectDirectories: this.dataScope.projectDirectories }),
      problems: parseNotes(files.filter((file) => isPathInDirectories(file.path, this.dataScope.problemDirectories))).filter((note) => note.frontmatter.type === "problem").map((note) => ({ path: note.path, title: titleFor(note), archived: note.frontmatter.archived === true || note.frontmatter.status === "archived" })),
      notes: this.app.vault.getMarkdownFiles().map((file) => ({ path: file.path, title: file.basename }))
    };
  }
  actions() {
    const writing = this.getWritingController();
    const run = (task) => {
      void task.catch((error) => new import_obsidian15.Notice(String(error)));
    };
    return {
      writingActions: {
        importWritingMaterials: (path) => run(writing.importMaterials(path)),
        selectWriting: (path) => this.navigate({ panel: "writing", writing: { selectedPath: path } }),
        createWriting: () => writing.create(),
        associateWriting: () => run(writing.associate()),
        initializeWriting: (path) => run(writing.initialize(path)),
        editWritingSummary: (path) => run(writing.editSummary(path)),
        editWritingArgument: (path) => run(writing.editArgument(path)),
        openWritingRegion: (path, region) => run(writing.open(path, region)),
        addWritingMaterial: (path, material) => run(writing.material(path, material)),
        removeWritingMaterial: (path, id) => run(writing.removeMaterial(path, id)),
        openWritingMaterial: (path, link) => run(writing.source(path, link)),
        openWritingSettings: () => {
          const app = this.app;
          app.setting?.open();
          app.setting?.openTabById("research-workbench");
        }
      },
      editResearchAnchor: () => void this.editResearchAnchor().catch((error) => new import_obsidian15.Notice(String(error))),
      editValidationPlan: (path) => void this.editValidationPlan(path).catch((error) => new import_obsidian15.Notice(String(error))),
      supplementRecord: (record) => void this.supplementRecord(record).catch((error) => new import_obsidian15.Notice(String(error))),
      continueRecord: (record) => {
        if (!record.entryId || !record.blockId || !this.columnStorage.recordResearch) return;
        void this.columnStorage.recordResearch({ projectPath: this.projectPath, problemPath: record.problemPaths?.length === 1 ? record.problemPaths[0] : void 0, initialReasoning: { parents: [{ path: record.path, entryId: record.entryId, blockId: record.blockId, title: record.title }] } }).catch((error) => new import_obsidian15.Notice(String(error)));
      },
      setHistoryState: (history) => {
        this.state.history = history;
      },
      goHome: () => this.navigate({ panel: "workspace", query: "", inboxAssociation: null }),
      goBack: () => this.navigateTo(this.pageHistory.back()),
      goForward: () => this.navigateTo(this.pageHistory.forward()),
      selectProject: (path) => this.navigate({ projectPath: path, panel: "workspace", query: "", inboxAssociation: null, expandedNextSteps: path === this.projectPath ? this.state.expandedNextSteps : [], writing: path === this.projectPath ? this.state.writing : {}, history: path === this.projectPath ? this.state.history : {} }),
      setNextStepsExpanded: (path, expanded) => {
        this.state.expandedNextSteps = expanded ? [.../* @__PURE__ */ new Set([...this.state.expandedNextSteps, path])] : this.state.expandedNextSteps.filter((value) => value !== path);
      },
      openNextSteps: (problem) => {
        void this.openNextSteps(problem.path).catch((error) => new import_obsidian15.Notice(String(error)));
      },
      selectPanel: (panel) => {
        if (panel === "inbox") {
          void this.openGlobalInbox();
          return;
        }
        this.navigate({ panel });
      },
      setProblemFilter: (filter) => {
        this.state.problemFilter = filter;
        this.renderCurrent();
      },
      setQuery: (query) => {
        this.state.query = query;
        if (this.queryRenderTimer !== void 0) clearTimeout(this.queryRenderTimer);
        this.queryRenderTimer = setTimeout(() => {
          this.queryRenderTimer = void 0;
          this.renderCurrent();
        }, 40);
      },
      setFilters: (filters) => {
        const includeArchived = (filters.__includeArchived ?? []).includes("true");
        this.state.status = filters.status ?? [];
        this.state.stage = filters.stage ?? [];
        this.state.researchRole = filters.researchRole ?? [];
        this.state.sources = filters.sources ?? [];
        this.state.fullText = (filters.__fullText ?? []).includes("true");
        if (this.state.includeArchived !== includeArchived) {
          this.state.includeArchived = includeArchived;
          this.rebuildCachedSnapshot();
        }
        this.renderCurrent();
      },
      toggleFullText: (value) => {
        this.state.fullText = value;
        this.renderCurrent();
      },
      openProjectNote: () => this.navigate({ panel: "project-note" }),
      openProblem: (problem) => void this.openFile(problem.path),
      createProject: () => void this.openProjectWizard(),
      createProblem: () => void this.createProblem(),
      createTask: () => void this.createTask(),
      projectContextMenu: (path, event) => this.showProjectContextMenu(path, event),
      openTask: (path) => void this.openFile(path),
      editTask: (path) => void this.editTask(path),
      associateProblem: () => void this.associateProblem(),
      recordProgress: (context) => {
        if (!this.columnStorage.recordResearch) {
          new import_obsidian15.Notice("\u8BB0\u5F55\u8FDB\u5C55\u529F\u80FD\u5C1A\u672A\u521D\u59CB\u5316\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u63D2\u4EF6\u3002");
          return;
        }
        void this.columnStorage.recordResearch(this.captureContext(context)).catch((error) => new import_obsidian15.Notice(String(error)));
      },
      recordIdea: (context) => void this.openCapture("new", this.captureContext(context)),
      addExistingNote: (context) => void this.openCapture("reference", this.captureContext(context)),
      openGoals: () => this.navigate({ panel: "goals" }),
      editGoals: () => void this.editGoals(),
      openRecords: () => this.navigate({ panel: "records" }),
      openRecord: (record) => void this.openProgressSource(record).catch((error) => new import_obsidian15.Notice(String(error))),
      openPendingInbox: () => void this.openGlobalInbox(),
      openInbox: () => this.viewMaterial("project", this.projectPath),
      archive: (path) => void this.archive(path),
      edit: (path) => void this.editProblem(path),
      editProperty: (path, entity, field, anchor) => void this.editInlineProperty(path, entity, field, anchor).catch((error) => new import_obsidian15.Notice(String(error))),
      toggleFocus: (problem) => void this.toggleFocus(problem.path, problem.focus),
      openEvent: (event) => void (event.kind === "record" ? this.openProgressSource(event) : this.openFile(event.path)).catch((error) => new import_obsidian15.Notice(String(error))),
      openPending: (input) => void this.openFile(input.path),
      transitionPending: (input, status) => void this.transitionPending(input.path, status),
      openSource: (entry) => this.openSource(entry),
      editInputAssociations: (entry) => void this.editInputAssociations(entry).catch((error) => new import_obsidian15.Notice(String(error))),
      viewMaterial: (kind, path) => this.viewMaterial(kind, path),
      setInboxView: (view) => {
        this.state.inboxView = view;
        this.renderCurrent();
      },
      setInboxKind: (kind) => {
        this.state.inboxKind = kind;
        this.renderCurrent();
      },
      clearInboxAssociation: () => this.navigate({ inboxAssociation: null })
    };
  }
  viewMaterial(kind, path) {
    this.navigate({ panel: "inbox", inboxAssociation: path ? { kind, path } : null, inboxView: "all", query: "" });
  }
  renderCurrent() {
    if (this.cachedFiles && !this.disposed) this.render();
  }
  render() {
    if (!this.isViewVisible()) {
      this.renderPending = true;
      return;
    }
    this.renderPending = false;
    let inboxProblemPaths = [];
    const association = this.state.inboxAssociation;
    if (association?.kind === "project" && this.cachedFiles && this.cachedProjects.some((project) => project.path === association.path)) inboxProblemPaths = buildProjectSnapshot(this.cachedFiles, association.path, { includeArchived: true, ...this.dataScope }).problems.map((problem) => problem.path);
    const active = this.contentEl.ownerDocument.activeElement;
    const composing = active && this.contentEl.contains(active) && active.matches('input.rw-search[data-composing="true"]');
    if (!composing) {
      this.panelCleanup?.();
      this.panelCleanup = void 0;
      this.columnController?.dispose();
      this.columnController = void 0;
      this.columnRoot = void 0;
    }
    const root = renderWorkbench(this.contentEl, {
      registerPanelCleanup: (dispose) => {
        this.panelCleanup = dispose;
      },
      state: this.state,
      projects: this.cachedProjects,
      snapshot: this.snapshot,
      events: this.cachedEvents,
      inbox: this.inbox,
      files: this.cachedFiles ?? [],
      inboxProblemPaths,
      inputConfigured: this.dataScope.inputDirectories.length > 0,
      writingContext: {
        drafts: buildWritingIndex(this.cachedFiles ?? [], { projectPath: this.projectPath, writingDirectories: this.dataScope.writingDirectories }),
        selectedPath: this.state.writing?.selectedPath,
        configured: this.dataScope.writingDirectories.length > 0,
        projectTitle: this.snapshot?.project.title ?? "",
        projectClaim: this.cachedFiles?.find((file) => file.path === this.projectPath) ? String(parseNote(this.cachedFiles.find((file) => file.path === this.projectPath)).frontmatter.paper_claim ?? "") : void 0
      },
      navigation: { canGoBack: this.pageHistory.canGoBack, canGoForward: this.pageHistory.canGoForward }
    }, this.actions());
    if (root !== this.columnRoot) {
      this.columnRoot = root;
      this.columnController = attachColumnLayout(root, this.columnPreferences, (value) => {
        this.columnPreferences = value;
        void Promise.resolve().then(() => this.columnStorage.save?.(value)).catch((error) => new import_obsidian15.Notice("\u65E0\u6CD5\u4FDD\u5B58\u680F\u5E03\u5C40\uFF1A" + String(error)));
      });
    }
  }
  async openCapture(mode, context = {}) {
    const directories = () => ({
      paper: captureDestinations("paper", this.captureDirectories, this.inputFallback),
      idea: captureDestinations("idea", this.captureDirectories, this.inputFallback),
      note: captureDestinations("note", this.captureDirectories, this.inputFallback)
    });
    new InboxCaptureModal(this.app, { mode, kind: mode === "new" ? "idea" : "note", context, directories, candidates: this.candidates(), submit: async (input) => {
      if (!CAPTURE_KINDS.includes(input.kind)) throw new Error("\u8BF7\u9009\u62E9\u6709\u6548\u7684\u8D44\u6599\u7C7B\u578B\u3002");
      if (!input.directory || !directories()[input.kind].includes(input.directory)) throw new Error("\u4FDD\u5B58\u76EE\u5F55\u914D\u7F6E\u5DF2\u53D8\u66F4\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u8BE5\u7C7B\u578B\u7684\u4FDD\u5B58\u76EE\u5F55\u3002");
      const path = await createInboxEntry(this.app, input, input.directory, this.templatePaths);
      await this.refreshAffected(path);
    } }).open();
  }
  async editInlineProperty(path, entity, field, anchor) {
    const file = this.app.vault.getFileByPath(path);
    if (!file) throw new Error("\u7B14\u8BB0\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u3002");
    const raw = await this.app.vault.read(file);
    if (!anchor.isConnected || this.disposed) return;
    const fm = parseNote({ path, content: raw }).frontmatter;
    const expectedHash = sha256(raw);
    const value = field === "tags" ? stringLinks(fm.tags) : typeof fm[field] === "string" ? fm[field] : "";
    this.closePropertyEditor = openPropertyEditor(anchor, {
      label: field === "status" ? entity === "problem" ? "\u95EE\u9898\u72B6\u6001" : "\u9879\u76EE\u72B6\u6001" : PROPERTY_LABELS[field],
      mode: field === "tags" ? "tags" : field === "current_gate" || field === "next_milestone" ? "text" : "single",
      value,
      choices: getPropertySuggestions((this.cachedFiles ?? []).filter((item) => isPathInDirectories(item.path, entity === "project" ? this.dataScope.projectDirectories : this.dataScope.problemDirectories)), entity, field),
      onSave: async (value2) => {
        await saveInlineProperty(this.app, path, expectedHash, field, value2);
        await this.refreshAffected(path);
      }
    });
  }
  async editInputAssociations(entry) {
    const file = this.app.vault.getFileByPath(entry.path);
    if (!file) throw new Error("\u8D44\u6599\u7B14\u8BB0\u5DF2\u4E0D\u5B58\u5728\u3002");
    const raw = await this.app.vault.read(file);
    const current = buildInboxIndex([{ path: entry.path, content: raw }], { includeArchived: true })[0];
    if (!current) throw new Error("\u8D44\u6599\u8BB0\u5F55\u5DF2\u6539\u53D8\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u3002");
    const expectedHash = sha256(raw);
    const candidates = this.candidates();
    new InboxAssociationsModal(this.app, current, candidates, async (links2) => {
      await updateInboxAssociations(this.app, entry.path, expectedHash, links2);
      await this.refreshAffected(entry.path);
    }, { onClose: () => this.renderCurrent() }).open();
  }
  openSource(entry) {
    const value = entry.sourceValue?.trim();
    if (!value) return;
    if (/^https?:\/\//i.test(value)) {
      window.open(value, "_blank", "noopener,noreferrer");
      return;
    }
    const path = resolveAssociationPath(value, this.app.vault.getMarkdownFiles());
    if (path) void this.openFile(path);
    else new import_obsidian15.Notice("\u65E0\u6CD5\u627E\u5230\u5173\u8054\u7684\u6765\u6E90\u7B14\u8BB0\u3002");
  }
  async openProgressSource(record) {
    const file = this.app.vault.getFileByPath(record.path);
    if (!file) throw new Error("\u8BB0\u5F55\u539F\u6587\u5DF2\u4E0D\u5B58\u5728\u3002");
    const raw = await this.app.vault.read(file);
    const entries = parseProgressEntries({ path: file.path, content: raw }, this.progressHeading);
    const entry = findProgressEntry(entries, { id: record.entryId, heading: record.heading, group: record.recordGroup, body: record.body, line: record.line });
    if (!entry) throw new Error("\u8BB0\u5F55\u5DF2\u79FB\u52A8\u6216\u5220\u9664\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
    await this.app.workspace.getLeaf("tab").openFile(file, { eState: { line: entry.line } });
  }
  researchSettings() {
    return { ...DEFAULT_SETTINGS, ...this.dataScope, templatePaths: this.templatePaths, captureDirectories: this.captureDirectories, progressHeading: this.progressHeading };
  }
  getResearchRecords(projectPath, problemPath) {
    if (!this.cachedFiles || this.dirtyPaths.size || this.refreshTask || this.disposed) return void 0;
    if (projectPath === this.projectPath && this.snapshot) return this.snapshot.records;
    return researchContextFromFiles(this.cachedFiles, this.researchSettings(), projectPath, problemPath).records;
  }
  contextStore() {
    return this.researchContext ?? (this.researchContext = new ResearchContextStore(this.app, () => this.researchSettings(), (path) => this.isTemplatePath(path)));
  }
  async refreshResearch(path) {
    this.researchContext?.invalidate(path);
    try {
      await this.refreshAffected(path);
    } catch {
      new import_obsidian15.Notice("\u5DF2\u4FDD\u5B58\uFF1B\u5DE5\u4F5C\u53F0\u5237\u65B0\u5931\u8D25\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u67E5\u770B\u3002");
    }
  }
  async editResearchAnchor() {
    const path = this.projectPath, file = this.app.vault.getFileByPath(path);
    if (!file) throw new Error("\u9879\u76EE\u539F\u6587\u5DF2\u4E0D\u5B58\u5728\u3002");
    const raw = await this.app.vault.read(file), fields = parseNote({ path, content: raw }).frontmatter;
    if (this.disposed) return;
    new ResearchAnchorModal(this.app, { research_question: typeof fields.research_question === "string" ? fields.research_question : "", paper_claim: typeof fields.paper_claim === "string" ? fields.paper_claim : "" }, async (patch) => {
      await writeResearchAnchor(this.app, path, sha256(raw), patch, this.researchSettings());
      await this.refreshResearch(path);
    }).open();
  }
  async editValidationPlan(path) {
    const file = this.app.vault.getFileByPath(path);
    if (!file) throw new Error("\u95EE\u9898\u539F\u6587\u5DF2\u4E0D\u5B58\u5728\u3002");
    const raw = await this.app.vault.read(file);
    if (this.disposed) return;
    new ValidationPlanModal(this.app, readValidationPlan(raw), async (plan) => {
      await writeProblemPlan(this.app, path, sha256(raw), plan, this.researchSettings());
      await this.refreshResearch(path);
    }).open();
  }
  async supplementRecord(record) {
    const file = this.app.vault.getFileByPath(record.path);
    if (!file) throw new Error("\u8BB0\u5F55\u539F\u6587\u5DF2\u4E0D\u5B58\u5728\u3002");
    const raw = await this.app.vault.read(file);
    const entry = findProgressEntry(parseProgressEntries({ path: record.path, content: raw }, this.progressHeading), { id: record.entryId, heading: record.heading, group: record.recordGroup, body: record.body }, true);
    if (!entry) throw new Error("\u8BB0\u5F55\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002");
    if (this.disposed) return;
    const current = { ...record, body: entry.body, reasoning: entry.reasoning, date: entry.date, time: entry.time };
    new ResearchReasoningModal(this.app, current, async () => (await this.contextStore().load(this.projectPath)).records.filter((value) => !(value.path === record.path && value.entryId === entry.id)), async (reasoning) => {
      const result = await writeRecordReasoning(this.app, entry, reasoning, this.researchSettings(), async () => (await this.contextStore().load()).records, (/* @__PURE__ */ new Date()).toISOString());
      if (this.state.history) this.state.history.selectedKey = result.path + "#" + result.entry.blockId;
      await this.refreshResearch(result.path);
    }).open();
  }
  async openNextSteps(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian15.TFile)) throw new Error("\u95EE\u9898\u539F\u6587\u5DF2\u4E0D\u5B58\u5728\u3002");
    const raw = await this.app.vault.read(file);
    const section = readNextSteps(parseNote({ path, content: raw }));
    const leaf = this.app.workspace.getLeaf("tab");
    if (section.line === void 0) await leaf.openFile(file);
    else await leaf.openFile(file, { eState: { line: section.line } });
  }
  async openFile(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file instanceof import_obsidian15.TFile) await this.app.workspace.getLeaf("tab").openFile(file);
  }
  async toggleFocus(problemPath, currentlyFocused) {
    const projectPath = this.projectPath;
    const project = this.app.vault.getAbstractFileByPath(projectPath);
    if (!(project instanceof import_obsidian15.TFile)) return;
    try {
      const raw = await this.app.vault.read(project);
      await setProjectProblemFocus(this.app, projectPath, problemPath, !currentlyFocused, sha256(raw), this.cachedFiles ?? []);
      await this.refreshAffected(projectPath);
    } catch (error) {
      new import_obsidian15.Notice(String(error));
    }
  }
  async archive(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian15.TFile)) return;
    try {
      await archiveEntity(this.app, path, sha256(await this.app.vault.read(file)));
      await this.refresh();
    } catch (error) {
      new import_obsidian15.Notice(String(error));
    }
  }
  showProjectContextMenu(path, event) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian15.TFile)) return;
    const menu = new import_obsidian15.Menu();
    menu.addItem((item) => item.setTitle("\u6253\u5F00\u9879\u76EE\u7B14\u8BB0").setIcon("file-text").onClick(() => void this.openFile(path)));
    menu.addItem((item) => item.setTitle("\u5F52\u6863\u9879\u76EE").setIcon("archive").onClick(async () => {
      try {
        await archiveEntity(this.app, path, sha256(await this.app.vault.read(file)));
        await this.refresh();
      } catch (error) {
        new import_obsidian15.Notice(String(error));
      }
    }));
    menu.addItem((item) => item.setTitle("\u5220\u9664\u9879\u76EE").setIcon("trash-2").setWarning(true).onClick(() => void this.confirmDeleteProject(file)));
    menu.showAtMouseEvent(event);
  }
  async confirmDeleteProject(file) {
    const modal = new import_obsidian15.ConfirmationModal(this.app);
    modal.setContent(`\u786E\u5B9A\u5220\u9664\u9879\u76EE\u201C${file.basename}\u201D\u5417\uFF1F

\u53EA\u5220\u9664\u9879\u76EE\u6587\u4EF6\uFF0C\u4E0D\u5220\u9664\u5173\u8054\u7684\u95EE\u9898\u3001\u4EFB\u52A1\u6216\u8D44\u6599\u3002`);
    modal.addButton((button) => button.setButtonText("\u5220\u9664\u9879\u76EE").setWarning().onClick(async () => {
      try {
        await this.app.vault.adapter.remove(file.path);
        await this.refresh();
      } catch (error) {
        new import_obsidian15.Notice(String(error));
      }
    }));
    modal.addCancelButton("\u53D6\u6D88");
    modal.open();
  }
  async editProblem(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian15.TFile)) return;
    try {
      const raw = await this.app.vault.read(file);
      if (this.disposed) return;
      const fm = parseNote({ path, content: raw }).frontmatter;
      const expectedHash = sha256(raw);
      const initial = { status: String(fm.status ?? ""), stage: String(fm.stage ?? ""), researchRole: String(fm.research_role ?? "") };
      new EditProblemModal(this.app, initial, async (result) => {
        const patch = {};
        for (const [key, field] of [["status", "status"], ["stage", "stage"], ["researchRole", "research_role"]]) {
          if (result[key] !== initial[key].trim()) patch[field] = result[key];
        }
        if (!Object.keys(patch).length) return;
        await writeFrontmatterWithExpectedHash(this.app, path, expectedHash, (frontmatter) => Object.assign(frontmatter, patch));
        await this.refreshAffected(path);
      }, { status: getPropertySuggestions(this.cachedFiles ?? [], "problem", "status"), stage: getPropertySuggestions(this.cachedFiles ?? [], "problem", "stage") }).open();
    } catch (error) {
      new import_obsidian15.Notice(String(error));
    }
  }
  async editGoals() {
    if (!this.snapshot) return;
    const file = this.app.vault.getAbstractFileByPath(this.projectPath);
    if (!(file instanceof import_obsidian15.TFile)) return;
    new EditGoalsModal(this.app, { currentGate: this.snapshot.project.currentGate ?? "", nextMilestone: this.snapshot.project.nextMilestone ?? "" }, async (result) => {
      try {
        await writeFrontmatterWithExpectedHash(this.app, this.projectPath, sha256(await this.app.vault.read(file)), (frontmatter) => {
          frontmatter.current_gate = result.currentGate;
          frontmatter.next_milestone = result.nextMilestone;
        });
        await this.refresh();
      } catch (error) {
        new import_obsidian15.Notice(String(error));
      }
    }).open();
  }
  async editTask(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian15.TFile)) return;
    const cache3 = this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
    new EditTaskModal(this.app, { status: String(cache3.status ?? "open"), priority: String(cache3.priority ?? ""), due: String(cache3.due ?? "") }, async (result) => {
      try {
        await updateTask(this.app, path, result, sha256(await this.app.vault.read(file)));
        await this.refresh();
      } catch (error) {
        new import_obsidian15.Notice(String(error));
      }
    }).open();
  }
  async associateProblem() {
    const files = this.cachedFiles ?? [];
    const current = new Set(this.snapshot?.problems.map((problem) => problem.path) ?? []);
    const candidates = getUnassociatedProblemCandidates(files, current, this.dataScope.problemDirectories);
    const projectPath = this.projectPath;
    new AssociateProblemModal(this.app, candidates, async (problemPath, focus) => {
      const project = this.app.vault.getAbstractFileByPath(projectPath);
      if (!(project instanceof import_obsidian15.TFile)) throw new Error("\u9879\u76EE\u7B14\u8BB0\u5DF2\u4E0D\u5B58\u5728\u3002");
      await linkExistingProblemToProject(this.app, projectPath, problemPath, { focus, expectedHash: sha256(await this.app.vault.read(project)), focusFiles: this.cachedFiles ?? [] });
      await this.refreshAffected(projectPath);
    }).open();
  }
  async openProjectWizard() {
    try {
      this.requireDirectory("projectDirectories");
      this.requireDirectory("problemDirectories");
    } catch (error) {
      new import_obsidian15.Notice(String(error));
      return;
    }
    new ProjectWizard(this.app, async (result) => {
      const created = await createProjectBundle(this.app, result, this.dataScope, this.templatePaths);
      this.projectPath = created.projectPath;
      this.state.projectPath = created.projectPath;
      await this.refresh();
      await this.openFile(created.problemPath);
    }).open();
  }
  async createProblem() {
    try {
      this.requireDirectory("problemDirectories");
    } catch (error) {
      new import_obsidian15.Notice(String(error));
      return;
    }
    new ProblemModal(this.app, async (result) => {
      if (!this.snapshot) return;
      const path = await createProblemForProject(this.app, this.projectPath, { title: result.title, question: result.question, status: "inbox", stage: "inbox", researchRole: "mainline", focus: false }, this.dataScope, this.templatePaths, this.cachedFiles ?? []);
      await this.refresh();
      await this.openFile(path);
    }).open();
  }
  async createTask() {
    let directory;
    try {
      directory = this.requireDirectory("taskDirectories");
    } catch (error) {
      new import_obsidian15.Notice(String(error));
      return;
    }
    new TaskModal(this.app, async (title) => {
      await createTaskEntry(this.app, { title, project: this.snapshot?.project.title ?? "Project", projectPath: this.projectPath }, directory, this.templatePaths);
      await this.refresh();
    }).open();
  }
  async openGlobalInbox() {
    this.navigate({ panel: "inbox", inboxAssociation: null, inboxView: "pending", inboxKind: "all", query: "" });
  }
  async captureExistingNote() {
    await this.openCapture("reference", {});
  }
  async createPending() {
    await this.openCapture("new", {});
  }
  async transitionPending(path, status) {
    const file = this.app.vault.getFileByPath(path);
    if (!file) return;
    try {
      const raw = await this.app.vault.read(file);
      await changeInboxState(this.app, path, sha256(raw), status);
      await this.refreshAffected(path);
    } catch (error) {
      new import_obsidian15.Notice(String(error));
      this.renderCurrent();
    }
  }
};

// src/ui/settings.ts
var import_obsidian16 = require("obsidian");
var ResearchWorkbenchSettingTab = class extends import_obsidian16.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    __publicField(this, "workbenchPlugin");
    this.workbenchPlugin = plugin;
  }
  display() {
    const plugin = this.workbenchPlugin;
    this.containerEl.empty();
    new import_obsidian16.Setting(this.containerEl).setName("Appearance").setHeading();
    new import_obsidian16.Setting(this.containerEl).setName("\u4FE1\u606F\u5BC6\u5EA6").addDropdown((dropdown) => dropdown.addOptions({ comfortable: "\u8212\u9002", standard: "\u6807\u51C6", compact: "\u7D27\u51D1" }).setValue(plugin.settings.density).onChange(async (value) => {
      await plugin.saveSettings({ density: value });
    }));
    new import_obsidian16.Setting(this.containerEl).setName("\u5F3A\u8C03\u8272").addDropdown((dropdown) => dropdown.addOptions({ theme: "\u8DDF\u968F Obsidian", indigo: "\u975B\u7D2B" }).setValue(plugin.settings.accentMode).onChange(async (value) => {
      await plugin.saveSettings({ accentMode: value });
    }));
    new import_obsidian16.Setting(this.containerEl).setName("\u6807\u7B7E\u663E\u793A").addDropdown((dropdown) => dropdown.addOptions({ full: "\u5B8C\u6574", compact: "\u7D27\u51D1", icon: "\u53EA\u663E\u793A\u56FE\u6807" }).setValue(plugin.settings.tagMode).onChange(async (value) => {
      await plugin.saveSettings({ tagMode: value });
    }));
    new import_obsidian16.Setting(this.containerEl).setName("\u56FE\u6807\u98CE\u683C").addDropdown((dropdown) => dropdown.addOptions({ linear: "\u7EBF\u6027", solid: "\u5B9E\u5FC3" }).setValue(plugin.settings.iconStyle).onChange(async (value) => {
      await plugin.saveSettings({ iconStyle: value });
    }));
    new import_obsidian16.Setting(this.containerEl).setName("Templates").setHeading();
    const templateSetting = (name, key) => {
      new import_obsidian16.Setting(this.containerEl).setName(name).setDesc("Vault \u5185\u76F8\u5BF9 Markdown \u8DEF\u5F84\uFF1B\u7559\u7A7A\u4F7F\u7528\u5185\u7F6E\u6A21\u677F\u3002").addText((text) => {
        text.inputEl.setAttribute("aria-label", name);
        text.setValue(plugin.settings.templatePaths[key]).onChange(async (value) => {
          await plugin.saveSettings({ templatePaths: { [key]: normalizeTemplatePaths({ [key]: value })[key] } });
        });
      });
    };
    templateSetting("\u9879\u76EE\u6A21\u677F", "project");
    templateSetting("\u95EE\u9898\u6A21\u677F", "problem");
    templateSetting("\u4EFB\u52A1\u6A21\u677F", "task");
    templateSetting("\u8BBA\u6587\u6A21\u677F", "paper");
    templateSetting("\u60F3\u6CD5\u6A21\u677F", "idea");
    templateSetting("\u7B14\u8BB0\u6A21\u677F", "note");
    new import_obsidian16.Setting(this.containerEl).setName("Data scope").setHeading();
    const scopeKeys = ["projectDirectories", "problemDirectories", "taskDirectories", "inputDirectories", "recordDirectories", "writingDirectories"];
    const capture = normalizeCaptureDirectories(plugin.settings.captureDirectories);
    const drafts = /* @__PURE__ */ new Map();
    const controls = [];
    const directorySetting = (name, description, key, initial) => {
      const draft = { name, value: initial.join(", ") };
      drafts.set(key, draft);
      new import_obsidian16.Setting(this.containerEl).setName(name).setDesc(description).addText((text) => {
        text.inputEl.setAttribute("aria-label", name);
        controls.push(text.inputEl);
        text.setValue(draft.value).onChange((value) => {
          draft.value = value;
        });
      });
    };
    directorySetting("\u9879\u76EE\u76EE\u5F55", "\u53EA\u8BFB\u53D6\u548C\u76D1\u542C\u8FD9\u4E9B\u76EE\u5F55\u4E2D\u7684\u9879\u76EE Markdown\u3002\u8DEF\u5F84\u76F8\u5BF9 Vault \u6839\u76EE\u5F55\uFF0C\u591A\u4E2A\u76EE\u5F55\u7528\u9017\u53F7\u5206\u9694\u3002", "projectDirectories", plugin.settings.projectDirectories);
    directorySetting("\u95EE\u9898\u76EE\u5F55", "\u53EA\u8BFB\u53D6\u8FD9\u4E9B\u76EE\u5F55\u4E2D\u7684\u7814\u7A76\u95EE\u9898\u3002", "problemDirectories", plugin.settings.problemDirectories);
    directorySetting("\u4EFB\u52A1\u76EE\u5F55", "\u53EA\u8BFB\u53D6\u8FD9\u4E9B\u76EE\u5F55\u4E2D\u7684\u4EFB\u52A1\u3002", "taskDirectories", plugin.settings.taskDirectories);
    directorySetting("\u8D44\u6599\u9ED8\u8BA4\u76EE\u5F55", "\u8D44\u6599\u7C7B\u578B\u672A\u5355\u72EC\u914D\u7F6E\u65F6\u4F7F\u7528\u8FD9\u4E9B\u76EE\u5F55\uFF1B\u7B2C\u4E00\u9879\u4E3A\u9ED8\u8BA4\u4FDD\u5B58\u4F4D\u7F6E\u3002", "inputDirectories", plugin.settings.inputDirectories);
    directorySetting("\u8FDB\u5C55\u8BB0\u5F55\u76EE\u5F55", "\u8BFB\u53D6\u8FD9\u4E9B\u76EE\u5F55\u4E2D\u7684\u7814\u7A76\u8FDB\u5C55\uFF0C\u5E76\u9650\u5236\u65E5\u8BB0\u5199\u5165\u8303\u56F4\uFF1B\u65E5\u8BB0\u76EE\u5F55\u3001\u65E5\u671F\u683C\u5F0F\u548C\u6A21\u677F\u6CBF\u7528 Daily Notes \u8BBE\u7F6E\u3002", "recordDirectories", plugin.settings.recordDirectories);
    directorySetting("\u5199\u4F5C\u76EE\u5F55", "\u8BFB\u53D6\u8FD9\u4E9B\u76EE\u5F55\u4E2D\u7684\u7A3F\u4EF6\uFF1B\u65B0\u7A3F\u4EF6\u4FDD\u5B58\u5728\u6240\u9009\u76EE\u5F55\u3002", "writingDirectories", plugin.settings.writingDirectories);
    let progressHeading = plugin.settings.progressHeading;
    new import_obsidian16.Setting(this.containerEl).setName("\u7814\u7A76\u8BB0\u5F55\u5C0F\u8282\u6807\u9898").setDesc("\u9ED8\u8BA4 Research\uFF0C\u517C\u5BB9\u65E2\u6709\u7814\u7A76\u8BB0\u5F55\u6807\u9898\uFF1B\u4FEE\u6539\u540E\u70B9\u51FB\u4E0B\u65B9\u5E94\u7528\u76EE\u5F55\u8BBE\u7F6E\u3002").addText((text) => {
      text.inputEl.setAttribute("aria-label", "\u7814\u7A76\u8BB0\u5F55\u5C0F\u8282\u6807\u9898");
      controls.push(text.inputEl);
      text.setValue(progressHeading).onChange((value) => {
        progressHeading = value;
      });
    });
    new import_obsidian16.Setting(this.containerEl).setName("\u8D44\u6599\u4FDD\u5B58\u76EE\u5F55").setHeading();
    for (const [kind, name] of [["paper", "\u8BBA\u6587\u4FDD\u5B58\u76EE\u5F55"], ["idea", "\u60F3\u6CD5\u4FDD\u5B58\u76EE\u5F55"], ["note", "\u7B14\u8BB0\u4FDD\u5B58\u76EE\u5F55"]]) {
      directorySetting(name, "\u8BFB\u53D6\u3001\u76D1\u542C\u5E76\u7EDF\u8BA1\u8FD9\u4E9B\u76EE\u5F55\u4E2D\u7684\u8D44\u6599\u3002\u586B\u5199 Vault \u6839\u76EE\u5F55\u4E0B\u5DF2\u5B58\u5728\u7684\u76F8\u5BF9\u76EE\u5F55\uFF0C\u591A\u4E2A\u76EE\u5F55\u7528\u9017\u53F7\u5206\u9694\uFF1B\u7B2C\u4E00\u9879\u4E3A\u9ED8\u8BA4\u4FDD\u5B58\u4F4D\u7F6E\uFF0C\u5F55\u5165\u65F6\u53EF\u5207\u6362\u3002\u7559\u7A7A\u6CBF\u7528\u8D44\u6599\u9ED8\u8BA4\u76EE\u5F55\u3002", kind, capture[kind]);
    }
    const error = this.containerEl.createDiv({ cls: "rw-form-error" });
    error.setAttribute("role", "alert");
    const message = this.containerEl.createDiv();
    message.setAttribute("role", "status");
    let saving = false;
    new import_obsidian16.Setting(this.containerEl).setName("\u5E94\u7528\u76EE\u5F55\u8BBE\u7F6E").setDesc("\u7EDF\u4E00\u4FDD\u5B58\u4EE5\u4E0A\u76EE\u5F55\u914D\u7F6E\u5E76\u66F4\u65B0\u5DE5\u4F5C\u53F0\u3002").addButton((button) => button.setButtonText("\u5E94\u7528\u76EE\u5F55\u8BBE\u7F6E").setCta().onClick(async () => {
      if (saving) return;
      error.setText("");
      message.setText("");
      if (!progressHeading.trim() || /[\r\n#]/.test(progressHeading)) {
        error.setText("\u7814\u7A76\u8BB0\u5F55\u5C0F\u8282\u6807\u9898\u8BF7\u8F93\u5165\u5355\u884C\u6587\u5B57\uFF0C\u4E0D\u5305\u542B #\u3002");
        return;
      }
      const parsed = /* @__PURE__ */ new Map();
      for (const [key, draft] of drafts) {
        try {
          parsed.set(key, parseDirectoryDraft(draft.value));
        } catch (reason) {
          error.setText(`${draft.name}\uFF1A${reason instanceof Error ? reason.message : String(reason)}`);
          return;
        }
      }
      saving = true;
      button.setDisabled(true);
      controls.forEach((control) => {
        control.disabled = true;
      });
      const patch = { progressHeading: progressHeading.trim(), captureDirectories: { paper: parsed.get("paper"), idea: parsed.get("idea"), note: parsed.get("note") } };
      scopeKeys.forEach((key) => {
        patch[key] = parsed.get(key);
      });
      try {
        await plugin.saveSettings(patch);
        message.setText("\u76EE\u5F55\u8BBE\u7F6E\u5DF2\u5E94\u7528\u3002");
      } catch (reason) {
        error.setText(reason instanceof Error ? reason.message : String(reason));
      } finally {
        saving = false;
        button.setDisabled(false);
        controls.forEach((control) => {
          control.disabled = false;
        });
      }
    }));
  }
};

// src/ui/progress-controller.ts
var import_obsidian18 = require("obsidian");

// src/ui/modals/progress-capture-modal.ts
var import_obsidian17 = require("obsidian");
var ProgressCaptureModal = class extends import_obsidian17.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
    __publicField(this, "saving", false);
    __publicField(this, "committed", false);
    __publicField(this, "reasoning");
  }
  close() {
    if (!this.saving) super.close();
  }
  focusBody() {
    this.contentEl.querySelector("[name=body]")?.focus();
  }
  onOpen() {
    this.contentEl.addClass("rw-modal-form", "rw-progress-modal");
    this.titleEl.setText("\u8BB0\u5F55\u7814\u7A76\u8FDB\u5C55");
    const target = this.contentEl.createEl("p", { cls: "rw-form-description rw-progress-destination" });
    target.setAttribute("aria-live", "polite");
    target.setText(this.options.destination());
    const title = createModalField(this.contentEl, { key: "progressTitle", control: "input", value: this.options.initial.title }).input;
    title.name = "title";
    const body = createModalField(this.contentEl, { key: "progressBody", control: "textarea", value: this.options.initial.body, required: true }).input;
    body.name = "body";
    body.rows = 10;
    const extras = this.contentEl.createDiv({ cls: "rw-editor-actions" });
    for (const label of ["Questions", "Next Steps"]) {
      const add = extras.createEl("button", { text: "+ " + label, type: "button" });
      add.onclick = () => {
        const next = insertOptionalProgressSection(body.value, label);
        body.value = next.body;
        body.focus();
        body.setSelectionRange(next.cursor, next.cursor);
      };
    }
    const project = createModalField(this.contentEl, { key: "progressProject", control: "select" }).input;
    project.name = "project";
    const problem = createModalField(this.contentEl, { key: "progressProblem", control: "select" }).input;
    problem.name = "problem";
    const populate = (select, choices, value, empty) => {
      select.empty();
      select.createEl("option", { value: "", text: empty });
      choices.forEach((choice) => select.createEl("option", { value: choice.path, text: choice.title }));
      if (value && !choices.some((choice) => choice.path === value)) select.createEl("option", { value, text: value + "\uFF08\u5F53\u524D\u4E0D\u53EF\u7528\uFF09" });
      select.value = value;
    };
    let initialized = false;
    const refresh = () => {
      const projectValue = initialized ? project.value : this.options.initial.projectPath || "";
      const problemValue = initialized ? problem.value : this.options.initial.problemPath || "";
      const choices = this.options.candidates();
      populate(project, choices.projects, projectValue, "\u4E0D\u5173\u8054\u9879\u76EE");
      populate(problem, choices.problems, problemValue, "\u4E0D\u5173\u8054\u95EE\u9898");
      target.setText(this.options.destination());
      initialized = true;
    };
    refresh();
    this.reasoning = createReasoningFields(this.contentEl, { initial: this.options.initial.reasoning, collapsed: true, inheritPlan: true, loadParents: () => this.options.loadParents?.(project.value || void 0, problem.value || void 0) ?? Promise.resolve([]) });
    project.onchange = problem.onchange = () => this.reasoning?.refreshParents();
    const error = this.contentEl.createDiv({ cls: "rw-form-error" });
    error.setAttribute("role", "alert");
    const actions = this.contentEl.createDiv({ cls: "modal-button-container" });
    const cancel = actions.createEl("button", { text: "\u53D6\u6D88", type: "button" });
    cancel.dataset.action = "cancel";
    cancel.onclick = () => this.close();
    const save2 = actions.createEl("button", { cls: "mod-cta", text: "\u4FDD\u5B58\u5230\u65E5\u8BB0", type: "button" });
    save2.dataset.action = "save";
    const submit = async () => {
      if (this.saving) return;
      error.setText("");
      const cleanedBody = cleanOptionalProgressSections(body.value);
      if (!cleanedBody.trim()) {
        error.setText("\u8BF7\u586B\u5199\u8FDB\u5C55\u6B63\u6587\u3002");
        body.focus();
        return;
      }
      this.saving = true;
      const controls = Array.from(this.contentEl.querySelectorAll("input,textarea,select,button"));
      controls.forEach((control) => {
        control.disabled = true;
      });
      this.reasoning?.setDisabled(true);
      try {
        const result = await this.options.submit({ title: title.value.trim(), body: cleanedBody, projectPath: project.value || void 0, problemPath: problem.value || void 0, reasoning: this.reasoning?.getValue(), inheritPlan: this.reasoning?.inheritPlan() });
        this.committed = true;
        this.saving = false;
        this.close();
        this.options.saved(result);
      } catch (reason) {
        error.setText(reason instanceof Error ? reason.message : String(reason));
        refresh();
      } finally {
        this.saving = false;
        controls.forEach((control) => {
          control.disabled = false;
        });
        this.reasoning?.setDisabled(false);
      }
    };
    save2.onclick = () => void submit();
    this.contentEl.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
        event.preventDefault();
        void submit();
      }
    });
    body.focus();
  }
  onClose() {
    this.reasoning?.dispose();
    this.contentEl.empty();
    if (!this.committed) this.options.cancelled();
  }
};

// src/ui/progress-controller.ts
var asMessage = (value) => value instanceof Error ? value.message : String(value);
function draftId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
}
function sourceLink(reference) {
  return "[[" + reference.path.replace(/\.md$/, "") + "|" + reference.title.replace(/[\r\n\[\]|]/g, " ") + "]]";
}
var ProgressController = class {
  constructor(app, settings, afterSave, clock = () => /* @__PURE__ */ new Date(), templateChanged = () => {
  }, cachedRecords = () => void 0) {
    this.app = app;
    this.settings = settings;
    this.afterSave = afterSave;
    this.clock = clock;
    this.templateChanged = templateChanged;
    this.cachedRecords = cachedRecords;
    __publicField(this, "pending");
    __publicField(this, "modal");
    __publicField(this, "disposed", false);
    __publicField(this, "templatePath", "");
    __publicField(this, "researchContext");
    this.researchContext = new ResearchContextStore(app, settings, (path) => this.isTemplate(path));
  }
  async initialize() {
    try {
      const config = await readDailyNoteConfiguration(this.app);
      this.setTemplate(config.template ? config.template.endsWith(".md") ? config.template : config.template + ".md" : "");
    } catch {
      this.setTemplate("");
    }
  }
  setTemplate(path) {
    if (this.templatePath === path) return;
    this.templatePath = path;
    this.templateChanged(path);
  }
  isTemplate(path) {
    return path === this.templatePath || Object.values(this.settings().templatePaths).includes(path);
  }
  entities() {
    const settings = this.settings();
    const result = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (this.isTemplate(file.path)) continue;
      const project = isPathInDirectories(file.path, settings.projectDirectories), problem = isPathInDirectories(file.path, settings.problemDirectories);
      if (!project && !problem) continue;
      const fields = this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
      if (fields.type !== "project" && fields.type !== "problem") continue;
      if (fields.type === "project" ? !project : !problem) continue;
      result.push({ path: file.path, title: typeof fields.title === "string" && fields.title.trim() ? fields.title.trim() : file.basename, fields, kind: fields.type });
    }
    return result.sort((a, b) => a.title.localeCompare(b.title) || a.path.localeCompare(b.path));
  }
  candidates() {
    const entities = this.entities();
    return { projects: entities.filter((entity) => entity.kind === "project"), problems: entities.filter((entity) => entity.kind === "problem") };
  }
  projectForProblem(path, entities) {
    const related = /* @__PURE__ */ new Set(), ancestors = /* @__PURE__ */ new Set();
    let current = path;
    while (current && !ancestors.has(current)) {
      ancestors.add(current);
      const entity = entities.find((entity2) => entity2.path === current);
      if (!entity) break;
      for (const link of [...stringLinks(entity.fields.project), ...stringLinks(entity.fields.projects), ...stringLinks(entity.fields.up)]) {
        const resolved = resolveAssociationPath(link, entities);
        if (resolved && entities.find((entity2) => entity2.path === resolved)?.kind === "project") related.add(resolved);
      }
      const parent = stringLinks(entity.fields.up).map((link) => resolveAssociationPath(link, entities)).find((value) => value && entities.find((entity2) => entity2.path === value)?.kind === "problem");
      current = parent;
    }
    for (const entity of entities.filter((entity2) => entity2.kind === "project")) if (stringLinks(entity.fields.problems).some((link) => {
      const path2 = resolveAssociationPath(link, entities);
      return !!path2 && ancestors.has(path2);
    })) related.add(entity.path);
    return related.size === 1 ? [...related][0] : void 0;
  }
  initial(options) {
    const entities = this.entities(), projects = entities.filter((entity) => entity.kind === "project"), problems = entities.filter((entity) => entity.kind === "problem");
    const explicit = !!(options.projectPath || options.problemPath);
    const active = this.app.workspace.getActiveFile?.();
    const sourcePath = options.sourcePath ?? options.problemPath ?? options.projectPath ?? active?.path;
    const source2 = sourcePath ? this.app.vault.getFileByPath(sourcePath) : void 0;
    const fields = source2 ? this.app.metadataCache.getFileCache(source2)?.frontmatter ?? {} : {};
    const unique = (values, choices) => {
      const matches = [...new Set(stringLinks(values).map((link) => resolveAssociationPath(link, choices)).filter((value) => !!value))];
      return matches.length === 1 ? matches[0] : void 0;
    };
    let projectPath = options.projectPath, problemPath = options.problemPath;
    if (!explicit && source2 && !this.isTemplate(source2.path)) {
      if (problems.some((problem) => problem.path === source2.path)) problemPath = source2.path;
      else if (projects.some((project) => project.path === source2.path)) projectPath = source2.path;
      else {
        problemPath = unique(fields.problems, problems);
        projectPath = unique([...stringLinks(fields.project), ...stringLinks(fields.projects)], projects);
      }
    }
    if (!projectPath && problemPath) projectPath = this.projectForProblem(problemPath, entities);
    let body = options.initialBody ?? (!explicit ? this.app.workspace.activeEditor?.editor?.getSelection() ?? "" : "");
    if (source2 && !entities.some((entity) => entity.path === source2.path) && !this.isTemplate(source2.path) && !isPathInDirectories(source2.path, this.settings().recordDirectories)) {
      const link = sourceLink({ path: source2.path, title: source2.basename });
      if (!body.includes(link)) body = body + "\n\n\u76F8\u5173\u6750\u6599\uFF1A" + link;
    }
    return { title: "", body, projectPath, problemPath, reasoning: options.initialReasoning };
  }
  recordResearch(options = {}) {
    if (this.pending) {
      this.modal?.focusBody();
      return this.pending;
    }
    const task = this.open(options);
    this.pending = task;
    const clear = () => {
      if (this.pending === task) {
        this.pending = void 0;
        this.modal = void 0;
      }
    };
    void task.then(clear, clear);
    return task;
  }
  async open(options) {
    if (this.disposed) throw new Error("\u8BB0\u5F55\u529F\u80FD\u5DF2\u5173\u95ED\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D Workbench\u3002");
    const now = this.clock(), initial = this.initial(options), id = draftId();
    let plan, configurationError = "";
    try {
      plan = await resolveDailyNotePlan(this.app, this.settings(), now);
      this.setTemplate(plan.templatePath);
    } catch (error) {
      configurationError = asMessage(error);
    }
    if (this.disposed) return null;
    return new Promise((resolve) => {
      this.modal = new ProgressCaptureModal(this.app, {
        loadParents: async (project, problem) => this.cachedRecords(project, problem) ?? (await this.researchContext.load(project, problem)).records,
        initial,
        candidates: () => this.candidates(),
        destination: () => plan ? "\u4FDD\u5B58\u5230\uFF1A" + plan.path + " \xB7 " + plan.time : configurationError,
        submit: async (input) => {
          if (this.disposed) throw new Error("\u8BB0\u5F55\u529F\u80FD\u5DF2\u5173\u95ED\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D Workbench\u3002");
          const current = await resolveDailyNotePlan(this.app, this.settings(), now);
          this.setTemplate(current.templatePath);
          if (!plan || dailyPlanKey(current) !== dailyPlanKey(plan)) {
            plan = current;
            throw new Error("\u65E5\u8BB0\u4FDD\u5B58\u4F4D\u7F6E\u6216\u914D\u7F6E\u5DF2\u53D8\u66F4\uFF0C\u8BF7\u786E\u8BA4\u663E\u793A\u7684\u76EE\u6807\u540E\u518D\u6B21\u4FDD\u5B58\u3002");
          }
          const choices = this.candidates();
          const reference = (path, candidates, label) => {
            if (!path) return void 0;
            const selected = candidates.find((candidate) => candidate.path === path);
            if (!selected) throw new Error(label + "\u5DF2\u4E0D\u5728\u914D\u7F6E\u8303\u56F4\u4E2D\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u6216\u6E05\u7A7A\u3002");
            return selected;
          };
          const project = reference(input.projectPath, choices.projects, "\u5173\u8054\u9879\u76EE"), problem = reference(input.problemPath, choices.problems, "\u5173\u8054\u95EE\u9898");
          const result = await serializeResearchWrite(this.app, async () => {
            let inherited = {};
            if (input.inheritPlan && problem) {
              const file = this.app.vault.getFileByPath(problem.path);
              if (!file) throw new Error("\u5173\u8054\u95EE\u9898\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002");
              inherited = readValidationPlan(await this.app.vault.read(file));
            }
            const reasoning = normalizeReasoning({ ...inherited, ...normalizeReasoning(input.reasoning) });
            if (reasoning.parents?.length) validateResearchParents(void 0, reasoning.parents, (await this.researchContext.load()).records);
            const result2 = await saveProgressRecord(this.app, current, { id, date: current.date, time: current.time, title: input.title, body: input.body, project, problem, reasoning, reasoningOrigin: "capture", planSource: Object.keys(inherited).length ? problem?.path : void 0 }, [...choices.projects, ...choices.problems]);
            this.researchContext.invalidate(result2.path);
            return result2;
          });
          if (!this.disposed) {
            try {
              await this.afterSave(result);
            } catch {
              new import_obsidian18.Notice("\u8FDB\u5C55\u5DF2\u4FDD\u5B58\uFF1B\u5DE5\u4F5C\u53F0\u5237\u65B0\u5931\u8D25\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u5DE5\u4F5C\u53F0\u67E5\u770B\u3002");
            }
            this.savedNotice(result, options.sourcePath ?? "");
          }
          return result;
        },
        saved: (result) => resolve(result),
        cancelled: () => resolve(null)
      });
      this.modal.open();
    });
  }
  savedNotice(result, source2) {
    if (typeof document === "undefined") {
      new import_obsidian18.Notice("\u5DF2\u8BB0\u5F55\u5230 " + result.path);
      return;
    }
    const fragment = document.createDocumentFragment();
    fragment.append("\u8FDB\u5C55\u5DF2\u4FDD\u5B58\u3002 ");
    const link = document.createElement("a");
    link.href = "#";
    link.textContent = "\u539F\u6587 / \u4FEE\u6539";
    link.onclick = (event) => {
      event.preventDefault();
      void this.app.workspace.openLinkText(result.path + "#^wb-progress-" + result.entry.id, source2, false);
    };
    fragment.append(link);
    new import_obsidian18.Notice(fragment);
  }
  dispose() {
    this.disposed = true;
    this.researchContext.dispose();
    this.modal?.close();
  }
};

// src/main.ts
var ResearchWorkbenchPlugin = class extends import_obsidian19.Plugin {
  constructor() {
    super(...arguments);
    __publicField(this, "settings", { ...DEFAULT_SETTINGS });
    __publicField(this, "progressController");
    __publicField(this, "settingsWrite", Promise.resolve());
  }
  async onload() {
    const loaded = await this.loadData() ?? {};
    this.settings = { ...DEFAULT_SETTINGS, ...loaded, columnLayout: normalizeColumnPreferences(loaded.columnLayout), templatePaths: normalizeTemplatePaths(loaded.templatePaths), captureDirectories: normalizeCaptureDirectories(loaded.captureDirectories), progressHeading: normalizeProgressHeading(loaded.progressHeading) };
    this.progressController = this.createProgressController();
    await this.progressController.initialize();
    this.registerView(VIEW_TYPE_RESEARCH_WORKBENCH, (leaf) => new ResearchWorkbenchView(leaf, this.settings, { preferences: this.settings.columnLayout, templatePaths: this.settings.templatePaths, progressHeading: this.settings.progressHeading, progressTemplatePath: this.progressController?.templatePath, recordResearch: (options) => this.recordResearch(options), save: (value) => this.saveColumnPreferences(value) }));
    this.addSettingTab(new ResearchWorkbenchSettingTab(this.app, this));
    this.addCommand({ id: "open-workbench", name: "Open workbench", callback: () => void this.activate() });
    this.addCommand({ id: "create-project", name: "Create project", callback: () => void this.withView((view) => view.openProjectWizard()) });
    this.addCommand({ id: "create-problem", name: "Create problem", callback: () => void this.withView((view) => view.createProblem()) });
    this.addCommand({ id: "create-task", name: "Create task", callback: () => void this.withView((view) => view.createTask()) });
    this.addCommand({ id: "record-research", name: "Record Research", callback: () => {
      void this.recordResearch().catch((error) => new import_obsidian19.Notice(String(error)));
    } });
    this.addCommand({ id: "record-idea", name: "Record idea", callback: () => void this.withView((view) => view.createPending()) });
    this.addCommand({ id: "open-writing", name: "Open writing lab", callback: () => void this.withView((view) => view.openWriting()) });
    this.addCommand({ id: "open-inbox", name: "Open inbox", callback: () => void this.withView((view) => view.openGlobalInbox()) });
    this.addCommand({ id: "reference-note", name: "Add existing note to inbox", callback: () => void this.withView((view) => view.captureExistingNote()) });
  }
  createProgressController() {
    return new ProgressController(this.app, () => this.settings, async (result) => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)) if (leaf.view instanceof ResearchWorkbenchView) await leaf.view.refreshProgressRecord(result.path);
    }, void 0, (path) => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)) if (leaf.view instanceof ResearchWorkbenchView) leaf.view.setProgressTemplatePath(path);
    }, (project, problem) => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)) if (leaf.view instanceof ResearchWorkbenchView) {
        const records = leaf.view.getResearchRecords(project, problem);
        if (records) return records;
      }
      return void 0;
    });
  }
  recordResearch(options = {}) {
    this.progressController ?? (this.progressController = this.createProgressController());
    const active = this.app.workspace.activeLeaf?.view;
    const context = active instanceof ResearchWorkbenchView ? active.getProgressContext() : {};
    return this.progressController.recordResearch({ ...context, ...options });
  }
  onunload() {
    this.progressController?.dispose();
  }
  saveSettings(patch = {}) {
    const changes = JSON.parse(JSON.stringify(patch));
    this.settingsWrite = this.settingsWrite.catch(() => {
    }).then(async () => {
      const next = { ...this.settings, ...changes, progressHeading: normalizeProgressHeading(changes.progressHeading ?? this.settings.progressHeading), templatePaths: normalizeTemplatePaths({ ...this.settings.templatePaths, ...changes.templatePaths }) };
      await this.saveData(next);
      this.settings = next;
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)) if (leaf.view instanceof ResearchWorkbenchView) {
        if (changes.templatePaths) leaf.view.setTemplatePaths(next.templatePaths);
        if (["projectDirectories", "problemDirectories", "taskDirectories", "inputDirectories", "recordDirectories", "writingDirectories", "captureDirectories"].some((key) => key in changes)) leaf.view.setDataScope(next);
        if ("progressHeading" in changes) leaf.view.setProgressHeading(next.progressHeading);
        if (changes.columnLayout) leaf.view.setColumnPreferences(next.columnLayout);
      }
    });
    return this.settingsWrite;
  }
  async saveColumnPreferences(value) {
    const preferences = normalizeColumnPreferences(value);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)) if (leaf.view instanceof ResearchWorkbenchView) leaf.view.setColumnPreferences(preferences);
    await this.saveSettings({ columnLayout: preferences });
  }
  async withView(action) {
    await this.activate();
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)[0];
    if (leaf?.view instanceof ResearchWorkbenchView) await action(leaf.view);
  }
  async activate() {
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)[0] ?? this.app.workspace.getLeaf(true);
    await leaf.setViewState({ type: VIEW_TYPE_RESEARCH_WORKBENCH, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
};
//# sourceMappingURL=main.js.map
