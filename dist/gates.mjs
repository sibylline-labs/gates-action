#!/usr/bin/env node
import { createRequire } from "node:module";
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);
var __require = /* @__PURE__ */ createRequire(import.meta.url);

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS(function(exports) {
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
  exports.ALIAS = ALIAS;
  exports.DOC = DOC;
  exports.MAP = MAP;
  exports.NODE_TYPE = NODE_TYPE;
  exports.PAIR = PAIR;
  exports.SCALAR = SCALAR;
  exports.SEQ = SEQ;
  exports.hasAnchor = hasAnchor;
  exports.isAlias = isAlias;
  exports.isCollection = isCollection;
  exports.isDocument = isDocument;
  exports.isMap = isMap;
  exports.isNode = isNode;
  exports.isPair = isPair;
  exports.isScalar = isScalar;
  exports.isSeq = isSeq;
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS(function(exports) {
  var identity = require_identity();
  var BREAK = /* @__PURE__ */ Symbol("break visit");
  var SKIP = /* @__PURE__ */ Symbol("skip children");
  var REMOVE = /* @__PURE__ */ Symbol("remove node");
  function visit(node, visitor) {
    const visitor_ = initVisitor(visitor);
    if (identity.isDocument(node)) {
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
    if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
      replaceNode(key, path, ctrl);
      return visit_(key, ctrl, visitor, path);
    }
    if (typeof ctrl !== "symbol") {
      if (identity.isCollection(node)) {
        path = Object.freeze(path.concat(node));
        for (let i = 0;i < node.items.length; ++i) {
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
      } else if (identity.isPair(node)) {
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
    if (identity.isDocument(node)) {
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
    if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
      replaceNode(key, path, ctrl);
      return visitAsync_(key, ctrl, visitor, path);
    }
    if (typeof ctrl !== "symbol") {
      if (identity.isCollection(node)) {
        path = Object.freeze(path.concat(node));
        for (let i = 0;i < node.items.length; ++i) {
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
      } else if (identity.isPair(node)) {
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
    if (identity.isMap(node))
      return visitor.Map?.(key, node, path);
    if (identity.isSeq(node))
      return visitor.Seq?.(key, node, path);
    if (identity.isPair(node))
      return visitor.Pair?.(key, node, path);
    if (identity.isScalar(node))
      return visitor.Scalar?.(key, node, path);
    if (identity.isAlias(node))
      return visitor.Alias?.(key, node, path);
    return;
  }
  function replaceNode(key, path, node) {
    const parent = path[path.length - 1];
    if (identity.isCollection(parent)) {
      parent.items[key] = node;
    } else if (identity.isPair(parent)) {
      if (key === "key")
        parent.key = node;
      else
        parent.value = node;
    } else if (identity.isDocument(parent)) {
      parent.contents = node;
    } else {
      const pt = identity.isAlias(parent) ? "alias" : "scalar";
      throw new Error(`Cannot replace node with ${pt} parent`);
    }
  }
  exports.visit = visit;
  exports.visitAsync = visitAsync;
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS(function(exports) {
  var identity = require_identity();
  var visit = require_visit();
  var escapeChars = {
    "!": "%21",
    ",": "%2C",
    "[": "%5B",
    "]": "%5D",
    "{": "%7B",
    "}": "%7D"
  };
  var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);

  class Directives {
    constructor(yaml, tags) {
      this.docStart = null;
      this.docEnd = false;
      this.yaml = Object.assign({}, Directives.defaultYaml, yaml);
      this.tags = Object.assign({}, Directives.defaultTags, tags);
    }
    clone() {
      const copy = new Directives(this.yaml, this.tags);
      copy.docStart = this.docStart;
      return copy;
    }
    atDocument() {
      const res = new Directives(this.yaml, this.tags);
      switch (this.yaml.version) {
        case "1.1":
          this.atNextDocument = true;
          break;
        case "1.2":
          this.atNextDocument = false;
          this.yaml = {
            explicit: Directives.defaultYaml.explicit,
            version: "1.2"
          };
          this.tags = Object.assign({}, Directives.defaultTags);
          break;
      }
      return res;
    }
    add(line, onError) {
      if (this.atNextDocument) {
        this.yaml = { explicit: Directives.defaultYaml.explicit, version: "1.1" };
        this.tags = Object.assign({}, Directives.defaultTags);
        this.atNextDocument = false;
      }
      const parts = line.trim().split(/[ \t]+/);
      const name = parts.shift();
      switch (name) {
        case "%TAG": {
          if (parts.length !== 2) {
            onError(0, "%TAG directive should contain exactly two parts");
            if (parts.length < 2)
              return false;
          }
          const [handle, prefix] = parts;
          this.tags[handle] = prefix;
          return true;
        }
        case "%YAML": {
          this.yaml.explicit = true;
          if (parts.length !== 1) {
            onError(0, "%YAML directive should contain exactly one part");
            return false;
          }
          const [version] = parts;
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
    tagName(source, onError) {
      if (source === "!")
        return "!";
      if (source[0] !== "!") {
        onError(`Not a valid tag: ${source}`);
        return null;
      }
      if (source[1] === "<") {
        const verbatim = source.slice(2, -1);
        if (verbatim === "!" || verbatim === "!!") {
          onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
          return null;
        }
        if (source[source.length - 1] !== ">")
          onError("Verbatim tags must end with a >");
        return verbatim;
      }
      const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
      if (!suffix)
        onError(`The ${source} tag has no suffix`);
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
        return source;
      onError(`Could not resolve tag: ${source}`);
      return null;
    }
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
      if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
        const tags = {};
        visit.visit(doc.contents, (_key, node) => {
          if (identity.isNode(node) && node.tag)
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
      return lines.join(`
`);
    }
  }
  Directives.defaultYaml = { explicit: false, version: "1.2" };
  Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
  exports.Directives = Directives;
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS(function(exports) {
  var identity = require_identity();
  var visit = require_visit();
  function anchorIsValid(anchor) {
    if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
      const sa = JSON.stringify(anchor);
      const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
      throw new Error(msg);
    }
    return true;
  }
  function anchorNames(root) {
    const anchors = new Set;
    visit.visit(root, {
      Value(_key, node) {
        if (node.anchor)
          anchors.add(node.anchor);
      }
    });
    return anchors;
  }
  function findNewAnchor(prefix, exclude) {
    for (let i = 1;; ++i) {
      const name = `${prefix}${i}`;
      if (!exclude.has(name))
        return name;
    }
  }
  function createNodeAnchors(doc, prefix) {
    const aliasObjects = [];
    const sourceObjects = new Map;
    let prevAnchors = null;
    return {
      onAnchor: (source) => {
        aliasObjects.push(source);
        prevAnchors ?? (prevAnchors = anchorNames(doc));
        const anchor = findNewAnchor(prefix, prevAnchors);
        prevAnchors.add(anchor);
        return anchor;
      },
      setAnchors: () => {
        for (const source of aliasObjects) {
          const ref = sourceObjects.get(source);
          if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
            ref.node.anchor = ref.anchor;
          } else {
            const error = new Error("Failed to resolve repeated object (this should not happen)");
            error.source = source;
            throw error;
          }
        }
      },
      sourceObjects
    };
  }
  exports.anchorIsValid = anchorIsValid;
  exports.anchorNames = anchorNames;
  exports.createNodeAnchors = createNodeAnchors;
  exports.findNewAnchor = findNewAnchor;
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS(function(exports) {
  function applyReviver(reviver, obj, key, val) {
    if (val && typeof val === "object") {
      if (Array.isArray(val)) {
        for (let i = 0, len = val.length;i < len; ++i) {
          const v0 = val[i];
          const v1 = applyReviver(reviver, val, String(i), v0);
          if (v1 === undefined)
            delete val[i];
          else if (v1 !== v0)
            val[i] = v1;
        }
      } else if (val instanceof Map) {
        for (const k of Array.from(val.keys())) {
          const v0 = val.get(k);
          const v1 = applyReviver(reviver, val, k, v0);
          if (v1 === undefined)
            val.delete(k);
          else if (v1 !== v0)
            val.set(k, v1);
        }
      } else if (val instanceof Set) {
        for (const v0 of Array.from(val)) {
          const v1 = applyReviver(reviver, val, v0, v0);
          if (v1 === undefined)
            val.delete(v0);
          else if (v1 !== v0) {
            val.delete(v0);
            val.add(v1);
          }
        }
      } else {
        for (const [k, v0] of Object.entries(val)) {
          const v1 = applyReviver(reviver, val, k, v0);
          if (v1 === undefined)
            delete val[k];
          else if (v1 !== v0)
            val[k] = v1;
        }
      }
    }
    return reviver.call(obj, key, val);
  }
  exports.applyReviver = applyReviver;
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS(function(exports) {
  var identity = require_identity();
  function toJS(value, arg, ctx) {
    if (Array.isArray(value))
      return value.map((v, i) => toJS(v, String(i), ctx));
    if (value && typeof value.toJSON === "function") {
      if (!ctx || !identity.hasAnchor(value))
        return value.toJSON(arg, ctx);
      const data = { aliasCount: 0, count: 1, res: undefined };
      ctx.anchors.set(value, data);
      ctx.onCreate = (res) => {
        data.res = res;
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
  exports.toJS = toJS;
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS(function(exports) {
  var applyReviver = require_applyReviver();
  var identity = require_identity();
  var toJS = require_toJS();

  class NodeBase {
    constructor(type) {
      Object.defineProperty(this, identity.NODE_TYPE, { value: type });
    }
    clone() {
      const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
      if (!identity.isDocument(doc))
        throw new TypeError("A document argument is required");
      const ctx = {
        anchors: new Map,
        doc,
        keep: true,
        mapAsMap: mapAsMap === true,
        mapKeyWarned: false,
        maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
      };
      const res = toJS.toJS(this, "", ctx);
      if (typeof onAnchor === "function")
        for (const { count, res } of ctx.anchors.values())
          onAnchor(res, count);
      return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
    }
  }
  exports.NodeBase = NodeBase;
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS(function(exports) {
  var anchors = require_anchors();
  var visit = require_visit();
  var identity = require_identity();
  var Node = require_Node();
  var toJS = require_toJS();

  class Alias extends Node.NodeBase {
    constructor(source) {
      super(identity.ALIAS);
      this.source = source;
      Object.defineProperty(this, "tag", {
        set() {
          throw new Error("Alias nodes cannot have tags");
        }
      });
    }
    resolve(doc, ctx) {
      if (ctx?.maxAliasCount === 0)
        throw new ReferenceError("Alias resolution is disabled");
      let nodes;
      if (ctx?.aliasResolveCache) {
        nodes = ctx.aliasResolveCache;
      } else {
        nodes = [];
        visit.visit(doc, {
          Node: (_key, node) => {
            if (identity.isAlias(node) || identity.hasAnchor(node))
              nodes.push(node);
          }
        });
        if (ctx)
          ctx.aliasResolveCache = nodes;
      }
      let found = undefined;
      for (const node of nodes) {
        if (node === this)
          break;
        if (node.anchor === this.source)
          found = node;
      }
      if (found && ctx) {
        const { anchors, doc, maxAliasCount } = ctx;
        let data = anchors.get(found);
        if (!data) {
          toJS.toJS(found, null, ctx);
          data = anchors.get(found);
        }
        if (data?.res === undefined) {
          const msg = "This should not happen: Alias anchor was not resolved?";
          throw new ReferenceError(msg);
        }
        if (maxAliasCount >= 0) {
          data.count += 1;
          if (data.aliasCount === 0)
            data.aliasCount = getAliasCount(doc, found, anchors);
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
      const source = this.resolve(ctx.doc, ctx);
      if (!source) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new ReferenceError(msg);
      }
      return ctx.anchors.get(source).res;
    }
    toString(ctx, _onComment, _onChompKeep) {
      const src = `*${this.source}`;
      if (ctx) {
        anchors.anchorIsValid(this.source);
        if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new Error(msg);
        }
        if (ctx.implicitKey)
          return `${src} `;
      }
      return src;
    }
  }
  function getAliasCount(doc, node, anchors) {
    if (identity.isAlias(node)) {
      const source = node.resolve(doc);
      const anchor = anchors && source && anchors.get(source);
      return anchor ? anchor.count * anchor.aliasCount : 0;
    } else if (identity.isCollection(node)) {
      let count = 0;
      for (const item of node.items) {
        const c = getAliasCount(doc, item, anchors);
        if (c > count)
          count = c;
      }
      return count;
    } else if (identity.isPair(node)) {
      const kc = getAliasCount(doc, node.key, anchors);
      const vc = getAliasCount(doc, node.value, anchors);
      return Math.max(kc, vc);
    }
    return 1;
  }
  exports.Alias = Alias;
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS(function(exports) {
  var identity = require_identity();
  var Node = require_Node();
  var toJS = require_toJS();
  var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";

  class Scalar extends Node.NodeBase {
    constructor(value) {
      super(identity.SCALAR);
      this.value = value;
    }
    toJSON(arg, ctx) {
      return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
    }
    toString() {
      return String(this.value);
    }
  }
  Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
  Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
  Scalar.PLAIN = "PLAIN";
  Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
  Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
  exports.Scalar = Scalar;
  exports.isScalarValue = isScalarValue;
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS(function(exports) {
  var Alias = require_Alias();
  var identity = require_identity();
  var Scalar = require_Scalar();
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
    if (identity.isDocument(value))
      value = value.contents;
    if (identity.isNode(value))
      return value;
    if (identity.isPair(value)) {
      const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
      map.items.push(value);
      return map;
    }
    if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
      value = value.valueOf();
    }
    const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
    let ref = undefined;
    if (aliasDuplicateObjects && value && typeof value === "object") {
      ref = sourceObjects.get(value);
      if (ref) {
        ref.anchor ?? (ref.anchor = onAnchor(value));
        return new Alias.Alias(ref.anchor);
      } else {
        ref = { anchor: null, node: null };
        sourceObjects.set(value, ref);
      }
    }
    if (tagName?.startsWith("!!"))
      tagName = defaultTagPrefix + tagName.slice(2);
    let tagObj = findTagObject(value, tagName, schema.tags);
    if (!tagObj) {
      if (value && typeof value.toJSON === "function") {
        value = value.toJSON();
      }
      if (!value || typeof value !== "object") {
        const node = new Scalar.Scalar(value);
        if (ref)
          ref.node = node;
        return node;
      }
      tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
    }
    if (onTagObj) {
      onTagObj(tagObj);
      delete ctx.onTagObj;
    }
    const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
    if (tagName)
      node.tag = tagName;
    else if (!tagObj.default)
      node.tag = tagObj.tag;
    if (ref)
      ref.node = node;
    return node;
  }
  exports.createNode = createNode;
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS(function(exports) {
  var createNode = require_createNode();
  var identity = require_identity();
  var Node = require_Node();
  function collectionFromPath(schema, path, value) {
    let v = value;
    for (let i = path.length - 1;i >= 0; --i) {
      const k = path[i];
      if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
        const a = [];
        a[k] = v;
        v = a;
      } else {
        v = new Map([[k, v]]);
      }
    }
    return createNode.createNode(v, undefined, {
      aliasDuplicateObjects: false,
      keepUndefined: false,
      onAnchor: () => {
        throw new Error("This should not happen, please report a bug.");
      },
      schema,
      sourceObjects: new Map
    });
  }
  var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;

  class Collection extends Node.NodeBase {
    constructor(type, schema) {
      super(type);
      Object.defineProperty(this, "schema", {
        value: schema,
        configurable: true,
        enumerable: false,
        writable: true
      });
    }
    clone(schema) {
      const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
      if (schema)
        copy.schema = schema;
      copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    addIn(path, value) {
      if (isEmptyPath(path))
        this.add(value);
      else {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (identity.isCollection(node))
          node.addIn(rest, value);
        else if (node === undefined && this.schema)
          this.set(key, collectionFromPath(this.schema, rest, value));
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
    }
    deleteIn(path) {
      const [key, ...rest] = path;
      if (rest.length === 0)
        return this.delete(key);
      const node = this.get(key, true);
      if (identity.isCollection(node))
        return node.deleteIn(rest);
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
    getIn(path, keepScalar) {
      const [key, ...rest] = path;
      const node = this.get(key, true);
      if (rest.length === 0)
        return !keepScalar && identity.isScalar(node) ? node.value : node;
      else
        return identity.isCollection(node) ? node.getIn(rest, keepScalar) : undefined;
    }
    hasAllNullValues(allowScalar) {
      return this.items.every((node) => {
        if (!identity.isPair(node))
          return false;
        const n = node.value;
        return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
      });
    }
    hasIn(path) {
      const [key, ...rest] = path;
      if (rest.length === 0)
        return this.has(key);
      const node = this.get(key, true);
      return identity.isCollection(node) ? node.hasIn(rest) : false;
    }
    setIn(path, value) {
      const [key, ...rest] = path;
      if (rest.length === 0) {
        this.set(key, value);
      } else {
        const node = this.get(key, true);
        if (identity.isCollection(node))
          node.setIn(rest, value);
        else if (node === undefined && this.schema)
          this.set(key, collectionFromPath(this.schema, rest, value));
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
    }
  }
  exports.Collection = Collection;
  exports.collectionFromPath = collectionFromPath;
  exports.isEmptyPath = isEmptyPath;
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS(function(exports) {
  var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
  function indentComment(comment, indent) {
    if (/^\n+$/.test(comment))
      return comment.substring(1);
    return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
  }
  var lineComment = (str, indent, comment) => str.endsWith(`
`) ? indentComment(comment, indent) : comment.includes(`
`) ? `
` + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
  exports.indentComment = indentComment;
  exports.lineComment = lineComment;
  exports.stringifyComment = stringifyComment;
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS(function(exports) {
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
    let end = lineWidth - indent.length;
    if (typeof indentAtStart === "number") {
      if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
        folds.push(0);
      else
        end = lineWidth - indentAtStart;
    }
    let split = undefined;
    let prev = undefined;
    let overflow = false;
    let i = -1;
    let escStart = -1;
    let escEnd = -1;
    if (mode === FOLD_BLOCK) {
      i = consumeMoreIndentedLines(text, i, indent.length);
      if (i !== -1)
        end = i + endStep;
    }
    for (let ch;ch = text[i += 1]; ) {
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
      if (ch === `
`) {
        if (mode === FOLD_BLOCK)
          i = consumeMoreIndentedLines(text, i, indent.length);
        end = i + indent.length + endStep;
        split = undefined;
      } else {
        if (ch === " " && prev && prev !== " " && prev !== `
` && prev !== "\t") {
          const next = text[i + 1];
          if (next && next !== " " && next !== `
` && next !== "\t")
            split = i;
        }
        if (i >= end) {
          if (split) {
            folds.push(split);
            end = split + endStep;
            split = undefined;
          } else if (mode === FOLD_QUOTED) {
            while (prev === " " || prev === "\t") {
              prev = ch;
              ch = text[i += 1];
              overflow = true;
            }
            const j = i > escEnd + 1 ? i - 2 : escStart - 1;
            if (escapedFolds[j])
              return text;
            folds.push(j);
            escapedFolds[j] = true;
            end = j + endStep;
            split = undefined;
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
    for (let i = 0;i < folds.length; ++i) {
      const fold = folds[i];
      const end = folds[i + 1] || text.length;
      if (fold === 0)
        res = `
${indent}${text.slice(0, end)}`;
      else {
        if (mode === FOLD_QUOTED && escapedFolds[fold])
          res += `${text[fold]}\\`;
        res += `
${indent}${text.slice(fold + 1, end)}`;
      }
    }
    return res;
  }
  function consumeMoreIndentedLines(text, i, indent) {
    let end = i;
    let start = i + 1;
    let ch = text[start];
    while (ch === " " || ch === "\t") {
      if (i < start + indent) {
        ch = text[++i];
      } else {
        do {
          ch = text[++i];
        } while (ch && ch !== `
`);
        end = i;
        start = i + 1;
        ch = text[start];
      }
    }
    return end;
  }
  exports.FOLD_BLOCK = FOLD_BLOCK;
  exports.FOLD_FLOW = FOLD_FLOW;
  exports.FOLD_QUOTED = FOLD_QUOTED;
  exports.foldFlowLines = foldFlowLines;
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var foldFlowLines = require_foldFlowLines();
  var getFoldOptions = (ctx, isBlock) => ({
    indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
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
    for (let i = 0, start = 0;i < strLen; ++i) {
      if (str[i] === `
`) {
        if (i - start > limit)
          return true;
        start = i + 1;
        if (strLen - start <= limit)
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
    let start = 0;
    for (let i = 0, ch = json[i];ch; ch = json[++i]) {
      if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
        str += json.slice(start, i) + "\\ ";
        i += 1;
        start = i;
        ch = "\\";
      }
      if (ch === "\\")
        switch (json[i + 1]) {
          case "u":
            {
              str += json.slice(start, i);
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
              start = i + 1;
            }
            break;
          case "n":
            if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
              i += 1;
            } else {
              str += json.slice(start, i) + `

`;
              while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                str += `
`;
                i += 2;
              }
              str += indent;
              if (json[i + 2] === " ")
                str += "\\";
              i += 1;
              start = i + 1;
            }
            break;
          default:
            i += 1;
        }
    }
    str = start ? str + json.slice(start) : json;
    return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
  }
  function singleQuotedString(value, ctx) {
    if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes(`
`) || /[ \t]\n|\n[ \t]/.test(value))
      return doubleQuotedString(value, ctx);
    const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
    const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
    return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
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
    blockEndNewlines = new RegExp(`(^|(?<!
))
+(?!
|$)`, "g");
  } catch {
    blockEndNewlines = /\n+(?!\n|$)/g;
  }
  function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
    const { blockQuote, commentString, lineWidth } = ctx.options;
    if (!blockQuote || /\n[\t ]+$/.test(value)) {
      return quotedString(value, ctx);
    }
    const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
    const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
    if (!value)
      return literal ? `|
` : `>
`;
    let chomp;
    let endStart;
    for (endStart = value.length;endStart > 0; --endStart) {
      const ch = value[endStart - 1];
      if (ch !== `
` && ch !== "\t" && ch !== " ")
        break;
    }
    let end = value.substring(endStart);
    const endNlPos = end.indexOf(`
`);
    if (endNlPos === -1) {
      chomp = "-";
    } else if (value === end || endNlPos !== end.length - 1) {
      chomp = "+";
      if (onChompKeep)
        onChompKeep();
    } else {
      chomp = "";
    }
    if (end) {
      value = value.slice(0, -end.length);
      if (end[end.length - 1] === `
`)
        end = end.slice(0, -1);
      end = end.replace(blockEndNewlines, `$&${indent}`);
    }
    let startWithSpace = false;
    let startEnd;
    let startNlPos = -1;
    for (startEnd = 0;startEnd < value.length; ++startEnd) {
      const ch = value[startEnd];
      if (ch === " ")
        startWithSpace = true;
      else if (ch === `
`)
        startNlPos = startEnd;
      else
        break;
    }
    let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
    if (start) {
      value = value.substring(start.length);
      start = start.replace(/\n+/g, `$&${indent}`);
    }
    const indentSize = indent ? "2" : "1";
    let header = (startWithSpace ? indentSize : "") + chomp;
    if (comment) {
      header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
      if (onComment)
        onComment();
    }
    if (!literal) {
      const foldedValue = value.replace(/\n+/g, `
$&`).replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
      let literalFallback = false;
      const foldOptions = getFoldOptions(ctx, true);
      if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
        foldOptions.onOverflow = () => {
          literalFallback = true;
        };
      }
      const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
      if (!literalFallback)
        return `>${header}
${indent}${body}`;
    }
    value = value.replace(/\n+/g, `$&${indent}`);
    return `|${header}
${indent}${start}${value}${end}`;
  }
  function plainString(item, ctx, onComment, onChompKeep) {
    const { type, value } = item;
    const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
    if (implicitKey && value.includes(`
`) || inFlow && /[[\]{},]/.test(value)) {
      return quotedString(value, ctx);
    }
    if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
      return implicitKey || inFlow || !value.includes(`
`) ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
    }
    if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes(`
`)) {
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
    return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
  }
  function stringifyString(item, ctx, onComment, onChompKeep) {
    const { implicitKey, inFlow } = ctx;
    const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
    let { type } = item;
    if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
      if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
        type = Scalar.Scalar.QUOTE_DOUBLE;
    }
    const _stringify = (_type) => {
      switch (_type) {
        case Scalar.Scalar.BLOCK_FOLDED:
        case Scalar.Scalar.BLOCK_LITERAL:
          return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
        case Scalar.Scalar.QUOTE_DOUBLE:
          return doubleQuotedString(ss.value, ctx);
        case Scalar.Scalar.QUOTE_SINGLE:
          return singleQuotedString(ss.value, ctx);
        case Scalar.Scalar.PLAIN:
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
  exports.stringifyString = stringifyString;
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS(function(exports) {
  var anchors = require_anchors();
  var identity = require_identity();
  var stringifyComment = require_stringifyComment();
  var stringifyString = require_stringifyString();
  function createStringifyContext(doc, options) {
    const opt = Object.assign({
      blockQuote: true,
      commentString: stringifyComment.stringifyComment,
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
      anchors: new Set,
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
    let tagObj = undefined;
    let obj;
    if (identity.isScalar(item)) {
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
  function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
    if (!doc.directives)
      return "";
    const props = [];
    const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
    if (anchor && anchors.anchorIsValid(anchor)) {
      anchors$1.add(anchor);
      props.push(`&${anchor}`);
    }
    const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
    if (tag)
      props.push(doc.directives.tagString(tag));
    return props.join(" ");
  }
  function stringify(item, ctx, onComment, onChompKeep) {
    if (identity.isPair(item))
      return item.toString(ctx, onComment, onChompKeep);
    if (identity.isAlias(item)) {
      if (ctx.doc.directives)
        return item.toString(ctx);
      if (ctx.resolvedAliases?.has(item)) {
        throw new TypeError(`Cannot stringify circular structure without alias nodes`);
      } else {
        if (ctx.resolvedAliases)
          ctx.resolvedAliases.add(item);
        else
          ctx.resolvedAliases = new Set([item]);
        item = item.resolve(ctx.doc);
      }
    }
    let tagObj = undefined;
    const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
    tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
    const props = stringifyProps(node, tagObj, ctx);
    if (props.length > 0)
      ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
    const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
    if (!props)
      return str;
    return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
  }
  exports.createStringifyContext = createStringifyContext;
  exports.stringify = stringify;
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS(function(exports) {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
  function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
    const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
    let keyComment = identity.isNode(key) && key.comment || null;
    if (simpleKeys) {
      if (keyComment) {
        throw new Error("With simple keys, key nodes cannot have comments");
      }
      if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
        const msg = "With simple keys, collection cannot be used as a key value";
        throw new Error(msg);
      }
    }
    let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
    ctx = Object.assign({}, ctx, {
      allNullValues: false,
      implicitKey: !explicitKey && (simpleKeys || !allNullValues),
      indent: indent + indentStep
    });
    let keyCommentDone = false;
    let chompKeep = false;
    let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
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
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    if (keyCommentDone)
      keyComment = null;
    if (explicitKey) {
      if (keyComment)
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      str = `? ${str}
${indent}:`;
    } else {
      str = `${str}:`;
      if (keyComment)
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
    }
    let vsb, vcb, valueComment;
    if (identity.isNode(value)) {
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
    if (!explicitKey && !keyComment && identity.isScalar(value))
      ctx.indentAtStart = str.length + 1;
    chompKeep = false;
    if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
      ctx.indent = ctx.indent.substring(2);
    }
    let valueCommentDone = false;
    const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
    let ws = " ";
    if (keyComment || vsb || vcb) {
      ws = vsb ? `
` : "";
      if (vcb) {
        const cs = commentString(vcb);
        ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
      }
      if (valueStr === "" && !ctx.inFlow) {
        if (ws === `
` && valueComment)
          ws = `

`;
      } else {
        ws += `
${ctx.indent}`;
      }
    } else if (!explicitKey && identity.isCollection(value)) {
      const vs0 = valueStr[0];
      const nl0 = valueStr.indexOf(`
`);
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
    } else if (valueStr === "" || valueStr[0] === `
`) {
      ws = "";
    }
    str += ws + valueStr;
    if (ctx.inFlow) {
      if (valueCommentDone && onComment)
        onComment();
    } else if (valueComment && !valueCommentDone) {
      str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
    } else if (chompKeep && onChompKeep) {
      onChompKeep();
    }
    return str;
  }
  exports.stringifyPair = stringifyPair;
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS(function(exports) {
  var node_process = __require("process");
  function debug(logLevel, ...messages) {
    if (logLevel === "debug")
      console.log(...messages);
  }
  function warn(logLevel, warning) {
    if (logLevel === "debug" || logLevel === "warn") {
      if (typeof node_process.emitWarning === "function")
        node_process.emitWarning(warning);
      else
        console.warn(warning);
    }
  }
  exports.debug = debug;
  exports.warn = warn;
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS(function(exports) {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var MERGE_KEY = "<<";
  var merge = {
    identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
    default: "key",
    tag: "tag:yaml.org,2002:merge",
    test: /^<<$/,
    resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
      addToJSMap: addMergeToJSMap
    }),
    stringify: () => MERGE_KEY
  };
  var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
  function addMergeToJSMap(ctx, map, value) {
    const source = resolveAliasValue(ctx, value);
    if (identity.isSeq(source))
      for (const it of source.items)
        mergeValue(ctx, map, it);
    else if (Array.isArray(source))
      for (const it of source)
        mergeValue(ctx, map, it);
    else
      mergeValue(ctx, map, source);
  }
  function mergeValue(ctx, map, value) {
    const source = resolveAliasValue(ctx, value);
    if (!identity.isMap(source))
      throw new Error("Merge sources must be maps or map aliases");
    const srcMap = source.toJSON(null, ctx, Map);
    for (const [key, value] of srcMap) {
      if (map instanceof Map) {
        if (!map.has(key))
          map.set(key, value);
      } else if (map instanceof Set) {
        map.add(key);
      } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
        Object.defineProperty(map, key, {
          value,
          writable: true,
          enumerable: true,
          configurable: true
        });
      }
    }
    return map;
  }
  function resolveAliasValue(ctx, value) {
    return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
  }
  exports.addMergeToJSMap = addMergeToJSMap;
  exports.isMergeKey = isMergeKey;
  exports.merge = merge;
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS(function(exports) {
  var log = require_log();
  var merge = require_merge();
  var stringify = require_stringify();
  var identity = require_identity();
  var toJS = require_toJS();
  function addPairToJSMap(ctx, map, { key, value }) {
    if (identity.isNode(key) && key.addToJSMap)
      key.addToJSMap(ctx, map, value);
    else if (merge.isMergeKey(ctx, key))
      merge.addMergeToJSMap(ctx, map, value);
    else {
      const jsKey = toJS.toJS(key, "", ctx);
      if (map instanceof Map) {
        map.set(jsKey, toJS.toJS(value, jsKey, ctx));
      } else if (map instanceof Set) {
        map.add(jsKey);
      } else {
        const stringKey = stringifyKey(key, jsKey, ctx);
        const jsValue = toJS.toJS(value, stringKey, ctx);
        if (stringKey in map)
          Object.defineProperty(map, stringKey, {
            value: jsValue,
            writable: true,
            enumerable: true,
            configurable: true
          });
        else
          map[stringKey] = jsValue;
      }
    }
    return map;
  }
  function stringifyKey(key, jsKey, ctx) {
    if (jsKey === null)
      return "";
    if (typeof jsKey !== "object")
      return String(jsKey);
    if (identity.isNode(key) && ctx?.doc) {
      const strCtx = stringify.createStringifyContext(ctx.doc, {});
      strCtx.anchors = new Set;
      for (const node of ctx.anchors.keys())
        strCtx.anchors.add(node.anchor);
      strCtx.inFlow = true;
      strCtx.inStringifyKey = true;
      const strKey = key.toString(strCtx);
      if (!ctx.mapKeyWarned) {
        let jsonStr = JSON.stringify(strKey);
        if (jsonStr.length > 40)
          jsonStr = jsonStr.substring(0, 36) + '..."';
        log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
        ctx.mapKeyWarned = true;
      }
      return strKey;
    }
    return JSON.stringify(jsKey);
  }
  exports.addPairToJSMap = addPairToJSMap;
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS(function(exports) {
  var createNode = require_createNode();
  var stringifyPair = require_stringifyPair();
  var addPairToJSMap = require_addPairToJSMap();
  var identity = require_identity();
  function createPair(key, value, ctx) {
    const k = createNode.createNode(key, undefined, ctx);
    const v = createNode.createNode(value, undefined, ctx);
    return new Pair(k, v);
  }

  class Pair {
    constructor(key, value = null) {
      Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
      this.key = key;
      this.value = value;
    }
    clone(schema) {
      let { key, value } = this;
      if (identity.isNode(key))
        key = key.clone(schema);
      if (identity.isNode(value))
        value = value.clone(schema);
      return new Pair(key, value);
    }
    toJSON(_, ctx) {
      const pair = ctx?.mapAsMap ? new Map : {};
      return addPairToJSMap.addPairToJSMap(ctx, pair, this);
    }
    toString(ctx, onComment, onChompKeep) {
      return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
    }
  }
  exports.Pair = Pair;
  exports.createPair = createPair;
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS(function(exports) {
  var identity = require_identity();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
  function stringifyCollection(collection, ctx, options) {
    const flow = ctx.inFlow ?? collection.flow;
    const stringify = flow ? stringifyFlowCollection : stringifyBlockCollection;
    return stringify(collection, ctx, options);
  }
  function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
    const { indent, options: { commentString } } = ctx;
    const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
    let chompKeep = false;
    const lines = [];
    for (let i = 0;i < items.length; ++i) {
      const item = items[i];
      let comment = null;
      if (identity.isNode(item)) {
        if (!chompKeep && item.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
        if (item.comment)
          comment = item.comment;
      } else if (identity.isPair(item)) {
        const ik = identity.isNode(item.key) ? item.key : null;
        if (ik) {
          if (!chompKeep && ik.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
        }
      }
      chompKeep = false;
      let str = stringify.stringify(item, itemCtx, () => comment = null, () => chompKeep = true);
      if (comment)
        str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
      if (chompKeep && comment)
        chompKeep = false;
      lines.push(blockItemPrefix + str);
    }
    let str;
    if (lines.length === 0) {
      str = flowChars.start + flowChars.end;
    } else {
      str = lines[0];
      for (let i = 1;i < lines.length; ++i) {
        const line = lines[i];
        str += line ? `
${indent}${line}` : `
`;
      }
    }
    if (comment) {
      str += `
` + stringifyComment.indentComment(commentString(comment), indent);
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
    for (let i = 0;i < items.length; ++i) {
      const item = items[i];
      let comment = null;
      if (identity.isNode(item)) {
        if (item.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, item.commentBefore, false);
        if (item.comment)
          comment = item.comment;
      } else if (identity.isPair(item)) {
        const ik = identity.isNode(item.key) ? item.key : null;
        if (ik) {
          if (ik.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, ik.commentBefore, false);
          if (ik.comment)
            reqNewline = true;
        }
        const iv = identity.isNode(item.value) ? item.value : null;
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
      let str = stringify.stringify(item, itemCtx, () => comment = null);
      reqNewline || (reqNewline = lines.length > linesAtValue || str.includes(`
`));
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
        str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
      lines.push(str);
      linesAtValue = lines.length;
    }
    const { start, end } = flowChars;
    if (lines.length === 0) {
      return start + end;
    } else {
      if (!reqNewline) {
        const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
        reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
      }
      if (reqNewline) {
        let str = start;
        for (const line of lines)
          str += line ? `
${indentStep}${indent}${line}` : `
`;
        return `${str}
${indent}${end}`;
      } else {
        return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
      }
    }
  }
  function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
    if (comment && chompKeep)
      comment = comment.replace(/^\n+/, "");
    if (comment) {
      const ic = stringifyComment.indentComment(commentString(comment), indent);
      lines.push(ic.trimStart());
    }
  }
  exports.stringifyCollection = stringifyCollection;
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS(function(exports) {
  var stringifyCollection = require_stringifyCollection();
  var addPairToJSMap = require_addPairToJSMap();
  var Collection = require_Collection();
  var identity = require_identity();
  var Pair = require_Pair();
  var Scalar = require_Scalar();
  function findPair(items, key) {
    const k = identity.isScalar(key) ? key.value : key;
    for (const it of items) {
      if (identity.isPair(it)) {
        if (it.key === key || it.key === k)
          return it;
        if (identity.isScalar(it.key) && it.key.value === k)
          return it;
      }
    }
    return;
  }

  class YAMLMap extends Collection.Collection {
    static get tagName() {
      return "tag:yaml.org,2002:map";
    }
    constructor(schema) {
      super(identity.MAP, schema);
      this.items = [];
    }
    static from(schema, obj, ctx) {
      const { keepUndefined, replacer } = ctx;
      const map = new this(schema);
      const add = (key, value) => {
        if (typeof replacer === "function")
          value = replacer.call(obj, key, value);
        else if (Array.isArray(replacer) && !replacer.includes(key))
          return;
        if (value !== undefined || keepUndefined)
          map.items.push(Pair.createPair(key, value, ctx));
      };
      if (obj instanceof Map) {
        for (const [key, value] of obj)
          add(key, value);
      } else if (obj && typeof obj === "object") {
        for (const key of Object.keys(obj))
          add(key, obj[key]);
      }
      if (typeof schema.sortMapEntries === "function") {
        map.items.sort(schema.sortMapEntries);
      }
      return map;
    }
    add(pair, overwrite) {
      let _pair;
      if (identity.isPair(pair))
        _pair = pair;
      else if (!pair || typeof pair !== "object" || !("key" in pair)) {
        _pair = new Pair.Pair(pair, pair?.value);
      } else
        _pair = new Pair.Pair(pair.key, pair.value);
      const prev = findPair(this.items, _pair.key);
      const sortEntries = this.schema?.sortMapEntries;
      if (prev) {
        if (!overwrite)
          throw new Error(`Key ${_pair.key} already set`);
        if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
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
      return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? undefined;
    }
    has(key) {
      return !!findPair(this.items, key);
    }
    set(key, value) {
      this.add(new Pair.Pair(key, value), true);
    }
    toJSON(_, ctx, Type) {
      const map = Type ? new Type : ctx?.mapAsMap ? new Map : {};
      if (ctx?.onCreate)
        ctx.onCreate(map);
      for (const item of this.items)
        addPairToJSMap.addPairToJSMap(ctx, map, item);
      return map;
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      for (const item of this.items) {
        if (!identity.isPair(item))
          throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
      }
      if (!ctx.allNullValues && this.hasAllNullValues(false))
        ctx = Object.assign({}, ctx, { allNullValues: true });
      return stringifyCollection.stringifyCollection(this, ctx, {
        blockItemPrefix: "",
        flowChars: { start: "{", end: "}" },
        itemIndent: ctx.indent || "",
        onChompKeep,
        onComment
      });
    }
  }
  exports.YAMLMap = YAMLMap;
  exports.findPair = findPair;
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS(function(exports) {
  var identity = require_identity();
  var YAMLMap = require_YAMLMap();
  var map = {
    collection: "map",
    default: true,
    nodeClass: YAMLMap.YAMLMap,
    tag: "tag:yaml.org,2002:map",
    resolve(map, onError) {
      if (!identity.isMap(map))
        onError("Expected a mapping for this tag");
      return map;
    },
    createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
  };
  exports.map = map;
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS(function(exports) {
  var createNode = require_createNode();
  var stringifyCollection = require_stringifyCollection();
  var Collection = require_Collection();
  var identity = require_identity();
  var Scalar = require_Scalar();
  var toJS = require_toJS();

  class YAMLSeq extends Collection.Collection {
    static get tagName() {
      return "tag:yaml.org,2002:seq";
    }
    constructor(schema) {
      super(identity.SEQ, schema);
      this.items = [];
    }
    add(value) {
      this.items.push(value);
    }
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
        return;
      const it = this.items[idx];
      return !keepScalar && identity.isScalar(it) ? it.value : it;
    }
    has(key) {
      const idx = asItemIndex(key);
      return typeof idx === "number" && idx < this.items.length;
    }
    set(key, value) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        throw new Error(`Expected a valid index, not ${key}.`);
      const prev = this.items[idx];
      if (identity.isScalar(prev) && Scalar.isScalarValue(value))
        prev.value = value;
      else
        this.items[idx] = value;
    }
    toJSON(_, ctx) {
      const seq = [];
      if (ctx?.onCreate)
        ctx.onCreate(seq);
      let i = 0;
      for (const item of this.items)
        seq.push(toJS.toJS(item, String(i++), ctx));
      return seq;
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      return stringifyCollection.stringifyCollection(this, ctx, {
        blockItemPrefix: "- ",
        flowChars: { start: "[", end: "]" },
        itemIndent: (ctx.indent || "") + "  ",
        onChompKeep,
        onComment
      });
    }
    static from(schema, obj, ctx) {
      const { replacer } = ctx;
      const seq = new this(schema);
      if (obj && Symbol.iterator in Object(obj)) {
        let i = 0;
        for (let it of obj) {
          if (typeof replacer === "function") {
            const key = obj instanceof Set ? it : String(i++);
            it = replacer.call(obj, key, it);
          }
          seq.items.push(createNode.createNode(it, undefined, ctx));
        }
      }
      return seq;
    }
  }
  function asItemIndex(key) {
    let idx = identity.isScalar(key) ? key.value : key;
    if (idx && typeof idx === "string")
      idx = Number(idx);
    return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
  }
  exports.YAMLSeq = YAMLSeq;
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS(function(exports) {
  var identity = require_identity();
  var YAMLSeq = require_YAMLSeq();
  var seq = {
    collection: "seq",
    default: true,
    nodeClass: YAMLSeq.YAMLSeq,
    tag: "tag:yaml.org,2002:seq",
    resolve(seq, onError) {
      if (!identity.isSeq(seq))
        onError("Expected a sequence for this tag");
      return seq;
    },
    createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
  };
  exports.seq = seq;
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS(function(exports) {
  var stringifyString = require_stringifyString();
  var string = {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str) => str,
    stringify(item, ctx, onComment, onChompKeep) {
      ctx = Object.assign({ actualString: true }, ctx);
      return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
    }
  };
  exports.string = string;
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var nullTag = {
    identify: (value) => value == null,
    createNode: () => new Scalar.Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^(?:~|[Nn]ull|NULL)?$/,
    resolve: () => new Scalar.Scalar(null),
    stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
  };
  exports.nullTag = nullTag;
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var boolTag = {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
    resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
    stringify({ source, value }, ctx) {
      if (source && boolTag.test.test(source)) {
        const sv = source[0] === "t" || source[0] === "T";
        if (value === sv)
          return source;
      }
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
  };
  exports.boolTag = boolTag;
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS(function(exports) {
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
  exports.stringifyNumber = stringifyNumber;
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var stringifyNumber = require_stringifyNumber();
  var floatNaN = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
    resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
    stringify: stringifyNumber.stringifyNumber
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
      return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
    }
  };
  var float = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
    resolve(str) {
      const node = new Scalar.Scalar(parseFloat(str));
      const dot = str.indexOf(".");
      if (dot !== -1 && str[str.length - 1] === "0")
        node.minFractionDigits = str.length - dot - 1;
      return node;
    },
    stringify: stringifyNumber.stringifyNumber
  };
  exports.float = float;
  exports.floatExp = floatExp;
  exports.floatNaN = floatNaN;
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS(function(exports) {
  var stringifyNumber = require_stringifyNumber();
  var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
  var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
  function intStringify(node, radix, prefix) {
    const { value } = node;
    if (intIdentify(value) && value >= 0)
      return prefix + value.toString(radix);
    return stringifyNumber.stringifyNumber(node);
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
    stringify: stringifyNumber.stringifyNumber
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
  exports.int = int;
  exports.intHex = intHex;
  exports.intOct = intOct;
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS(function(exports) {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var bool = require_bool();
  var float = require_float();
  var int = require_int();
  var schema = [
    map.map,
    seq.seq,
    string.string,
    _null.nullTag,
    bool.boolTag,
    int.intOct,
    int.int,
    int.intHex,
    float.floatNaN,
    float.floatExp,
    float.float
  ];
  exports.schema = schema;
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var map = require_map();
  var seq = require_seq();
  function intIdentify(value) {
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
      createNode: () => new Scalar.Scalar(null),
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
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^-?(?:0|[1-9][0-9]*)$/,
      resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
      stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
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
  var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
  exports.schema = schema;
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS(function(exports) {
  var node_buffer = __require("buffer");
  var Scalar = require_Scalar();
  var stringifyString = require_stringifyString();
  var binary = {
    identify: (value) => value instanceof Uint8Array,
    default: false,
    tag: "tag:yaml.org,2002:binary",
    resolve(src, onError) {
      if (typeof node_buffer.Buffer === "function") {
        return node_buffer.Buffer.from(src, "base64");
      } else if (typeof atob === "function") {
        const str = atob(src.replace(/[\n\r]/g, ""));
        const buffer = new Uint8Array(str.length);
        for (let i = 0;i < str.length; ++i)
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
      if (typeof node_buffer.Buffer === "function") {
        str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
      } else if (typeof btoa === "function") {
        let s = "";
        for (let i = 0;i < buf.length; ++i)
          s += String.fromCharCode(buf[i]);
        str = btoa(s);
      } else {
        throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
      }
      type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
        const n = Math.ceil(str.length / lineWidth);
        const lines = new Array(n);
        for (let i = 0, o = 0;i < n; ++i, o += lineWidth) {
          lines[i] = str.substr(o, lineWidth);
        }
        str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? `
` : " ");
      }
      return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
    }
  };
  exports.binary = binary;
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS(function(exports) {
  var identity = require_identity();
  var Pair = require_Pair();
  var Scalar = require_Scalar();
  var YAMLSeq = require_YAMLSeq();
  function resolvePairs(seq, onError) {
    if (identity.isSeq(seq)) {
      for (let i = 0;i < seq.items.length; ++i) {
        let item = seq.items[i];
        if (identity.isPair(item))
          continue;
        else if (identity.isMap(item)) {
          if (item.items.length > 1)
            onError("Each pair must have its own sequence indicator");
          const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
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
        seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
      }
    } else
      onError("Expected a sequence for this tag");
    return seq;
  }
  function createPairs(schema, iterable, ctx) {
    const { replacer } = ctx;
    const pairs = new YAMLSeq.YAMLSeq(schema);
    pairs.tag = "tag:yaml.org,2002:pairs";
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
        pairs.items.push(Pair.createPair(key, value, ctx));
      }
    return pairs;
  }
  var pairs = {
    collection: "seq",
    default: false,
    tag: "tag:yaml.org,2002:pairs",
    resolve: resolvePairs,
    createNode: createPairs
  };
  exports.createPairs = createPairs;
  exports.pairs = pairs;
  exports.resolvePairs = resolvePairs;
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS(function(exports) {
  var identity = require_identity();
  var toJS = require_toJS();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var pairs = require_pairs();

  class YAMLOMap extends YAMLSeq.YAMLSeq {
    constructor() {
      super();
      this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
      this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
      this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
      this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
      this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
      this.tag = YAMLOMap.tag;
    }
    toJSON(_, ctx) {
      if (!ctx)
        return super.toJSON(_);
      const map = new Map;
      if (ctx?.onCreate)
        ctx.onCreate(map);
      for (const pair of this.items) {
        let key, value;
        if (identity.isPair(pair)) {
          key = toJS.toJS(pair.key, "", ctx);
          value = toJS.toJS(pair.value, key, ctx);
        } else {
          key = toJS.toJS(pair, "", ctx);
        }
        if (map.has(key))
          throw new Error("Ordered maps must not include duplicate keys");
        map.set(key, value);
      }
      return map;
    }
    static from(schema, iterable, ctx) {
      const pairs$1 = pairs.createPairs(schema, iterable, ctx);
      const omap = new this;
      omap.items = pairs$1.items;
      return omap;
    }
  }
  YAMLOMap.tag = "tag:yaml.org,2002:omap";
  var omap = {
    collection: "seq",
    identify: (value) => value instanceof Map,
    nodeClass: YAMLOMap,
    default: false,
    tag: "tag:yaml.org,2002:omap",
    resolve(seq, onError) {
      const pairs$1 = pairs.resolvePairs(seq, onError);
      const seenKeys = [];
      for (const { key } of pairs$1.items) {
        if (identity.isScalar(key)) {
          if (seenKeys.includes(key.value)) {
            onError(`Ordered maps must not include duplicate keys: ${key.value}`);
          } else {
            seenKeys.push(key.value);
          }
        }
      }
      return Object.assign(new YAMLOMap, pairs$1);
    },
    createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
  };
  exports.YAMLOMap = YAMLOMap;
  exports.omap = omap;
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  function boolStringify({ value, source }, ctx) {
    const boolObj = value ? trueTag : falseTag;
    if (source && boolObj.test.test(source))
      return source;
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
  var trueTag = {
    identify: (value) => value === true,
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
    resolve: () => new Scalar.Scalar(true),
    stringify: boolStringify
  };
  var falseTag = {
    identify: (value) => value === false,
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
    resolve: () => new Scalar.Scalar(false),
    stringify: boolStringify
  };
  exports.falseTag = falseTag;
  exports.trueTag = trueTag;
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var stringifyNumber = require_stringifyNumber();
  var floatNaN = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
    resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
    stringify: stringifyNumber.stringifyNumber
  };
  var floatExp = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "EXP",
    test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
    resolve: (str) => parseFloat(str.replace(/_/g, "")),
    stringify(node) {
      const num = Number(node.value);
      return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
    }
  };
  var float = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
    resolve(str) {
      const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
      const dot = str.indexOf(".");
      if (dot !== -1) {
        const f = str.substring(dot + 1).replace(/_/g, "");
        if (f[f.length - 1] === "0")
          node.minFractionDigits = f.length;
      }
      return node;
    },
    stringify: stringifyNumber.stringifyNumber
  };
  exports.float = float;
  exports.floatExp = floatExp;
  exports.floatNaN = floatNaN;
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS(function(exports) {
  var stringifyNumber = require_stringifyNumber();
  var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
  function intResolve(str, offset, radix, { intAsBigInt }) {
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
      const n = BigInt(str);
      return sign === "-" ? BigInt(-1) * n : n;
    }
    const n = parseInt(str, radix);
    return sign === "-" ? -1 * n : n;
  }
  function intStringify(node, radix, prefix) {
    const { value } = node;
    if (intIdentify(value)) {
      const str = value.toString(radix);
      return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
    }
    return stringifyNumber.stringifyNumber(node);
  }
  var intBin = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "BIN",
    test: /^[-+]?0b[0-1_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
    stringify: (node) => intStringify(node, 2, "0b")
  };
  var intOct = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "OCT",
    test: /^[-+]?0[0-7_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
    stringify: (node) => intStringify(node, 8, "0")
  };
  var int = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^[-+]?[0-9][0-9_]*$/,
    resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
    stringify: stringifyNumber.stringifyNumber
  };
  var intHex = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "HEX",
    test: /^[-+]?0x[0-9a-fA-F_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
    stringify: (node) => intStringify(node, 16, "0x")
  };
  exports.int = int;
  exports.intBin = intBin;
  exports.intHex = intHex;
  exports.intOct = intOct;
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS(function(exports) {
  var identity = require_identity();
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();

  class YAMLSet extends YAMLMap.YAMLMap {
    constructor(schema) {
      super(schema);
      this.tag = YAMLSet.tag;
    }
    add(key) {
      let pair;
      if (identity.isPair(key))
        pair = key;
      else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
        pair = new Pair.Pair(key.key, null);
      else
        pair = new Pair.Pair(key, null);
      const prev = YAMLMap.findPair(this.items, pair.key);
      if (!prev)
        this.items.push(pair);
    }
    get(key, keepPair) {
      const pair = YAMLMap.findPair(this.items, key);
      return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
    }
    set(key, value) {
      if (typeof value !== "boolean")
        throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
      const prev = YAMLMap.findPair(this.items, key);
      if (prev && !value) {
        this.items.splice(this.items.indexOf(prev), 1);
      } else if (!prev && value) {
        this.items.push(new Pair.Pair(key));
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
    static from(schema, iterable, ctx) {
      const { replacer } = ctx;
      const set = new this(schema);
      if (iterable && Symbol.iterator in Object(iterable))
        for (let value of iterable) {
          if (typeof replacer === "function")
            value = replacer.call(iterable, value, value);
          set.items.push(Pair.createPair(value, null, ctx));
        }
      return set;
    }
  }
  YAMLSet.tag = "tag:yaml.org,2002:set";
  var set = {
    collection: "map",
    identify: (value) => value instanceof Set,
    nodeClass: YAMLSet,
    default: false,
    tag: "tag:yaml.org,2002:set",
    createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
    resolve(map, onError) {
      if (identity.isMap(map)) {
        if (map.hasAllNullValues(true))
          return Object.assign(new YAMLSet, map);
        else
          onError("Set items must all have null values");
      } else
        onError("Expected a mapping for this tag");
      return map;
    }
  };
  exports.YAMLSet = YAMLSet;
  exports.set = set;
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS(function(exports) {
  var stringifyNumber = require_stringifyNumber();
  function parseSexagesimal(str, asBigInt) {
    const sign = str[0];
    const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
    const num = (n) => asBigInt ? BigInt(n) : Number(n);
    const res = parts.replace(/_/g, "").split(":").reduce((res, p) => res * num(60) + num(p), num(0));
    return sign === "-" ? num(-1) * res : res;
  }
  function stringifySexagesimal(node) {
    let { value } = node;
    let num = (n) => n;
    if (typeof value === "bigint")
      num = (n) => BigInt(n);
    else if (isNaN(value) || !isFinite(value))
      return stringifyNumber.stringifyNumber(node);
    let sign = "";
    if (value < 0) {
      sign = "-";
      value *= num(-1);
    }
    const _60 = num(60);
    const parts = [value % _60];
    if (value < 60) {
      parts.unshift(0);
    } else {
      value = (value - parts[0]) / _60;
      parts.unshift(value % _60);
      if (value >= 60) {
        value = (value - parts[0]) / _60;
        parts.unshift(value);
      }
    }
    return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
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
    test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})" + "(?:" + "(?:t|T|[ \\t]+)" + "([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)" + "(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?" + ")?$"),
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
        date -= 60000 * d;
      }
      return new Date(date);
    },
    stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
  };
  exports.floatTime = floatTime;
  exports.intTime = intTime;
  exports.timestamp = timestamp;
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS(function(exports) {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var binary = require_binary();
  var bool = require_bool2();
  var float = require_float2();
  var int = require_int2();
  var merge = require_merge();
  var omap = require_omap();
  var pairs = require_pairs();
  var set = require_set();
  var timestamp = require_timestamp();
  var schema = [
    map.map,
    seq.seq,
    string.string,
    _null.nullTag,
    bool.trueTag,
    bool.falseTag,
    int.intBin,
    int.intOct,
    int.int,
    int.intHex,
    float.floatNaN,
    float.floatExp,
    float.float,
    binary.binary,
    merge.merge,
    omap.omap,
    pairs.pairs,
    set.set,
    timestamp.intTime,
    timestamp.floatTime,
    timestamp.timestamp
  ];
  exports.schema = schema;
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS(function(exports) {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var bool = require_bool();
  var float = require_float();
  var int = require_int();
  var schema = require_schema();
  var schema$1 = require_schema2();
  var binary = require_binary();
  var merge = require_merge();
  var omap = require_omap();
  var pairs = require_pairs();
  var schema$2 = require_schema3();
  var set = require_set();
  var timestamp = require_timestamp();
  var schemas = new Map([
    ["core", schema.schema],
    ["failsafe", [map.map, seq.seq, string.string]],
    ["json", schema$1.schema],
    ["yaml11", schema$2.schema],
    ["yaml-1.1", schema$2.schema]
  ]);
  var tagsByName = {
    binary: binary.binary,
    bool: bool.boolTag,
    float: float.float,
    floatExp: float.floatExp,
    floatNaN: float.floatNaN,
    floatTime: timestamp.floatTime,
    int: int.int,
    intHex: int.intHex,
    intOct: int.intOct,
    intTime: timestamp.intTime,
    map: map.map,
    merge: merge.merge,
    null: _null.nullTag,
    omap: omap.omap,
    pairs: pairs.pairs,
    seq: seq.seq,
    set: set.set,
    timestamp: timestamp.timestamp
  };
  var coreKnownTags = {
    "tag:yaml.org,2002:binary": binary.binary,
    "tag:yaml.org,2002:merge": merge.merge,
    "tag:yaml.org,2002:omap": omap.omap,
    "tag:yaml.org,2002:pairs": pairs.pairs,
    "tag:yaml.org,2002:set": set.set,
    "tag:yaml.org,2002:timestamp": timestamp.timestamp
  };
  function getTags(customTags, schemaName, addMergeTag) {
    const schemaTags = schemas.get(schemaName);
    if (schemaTags && !customTags) {
      return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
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
      tags = tags.concat(merge.merge);
    return tags.reduce((tags, tag) => {
      const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
      if (!tagObj) {
        const tagName = JSON.stringify(tag);
        const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
        throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
      }
      if (!tags.includes(tagObj))
        tags.push(tagObj);
      return tags;
    }, []);
  }
  exports.coreKnownTags = coreKnownTags;
  exports.getTags = getTags;
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS(function(exports) {
  var identity = require_identity();
  var map = require_map();
  var seq = require_seq();
  var string = require_string();
  var tags = require_tags();
  var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;

  class Schema {
    constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
      this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
      this.name = typeof schema === "string" && schema || "core";
      this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
      this.tags = tags.getTags(customTags, this.name, merge);
      this.toStringOptions = toStringDefaults ?? null;
      Object.defineProperty(this, identity.MAP, { value: map.map });
      Object.defineProperty(this, identity.SCALAR, { value: string.string });
      Object.defineProperty(this, identity.SEQ, { value: seq.seq });
      this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
    }
    clone() {
      const copy = Object.create(Schema.prototype, Object.getOwnPropertyDescriptors(this));
      copy.tags = this.tags.slice();
      return copy;
    }
  }
  exports.Schema = Schema;
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS(function(exports) {
  var identity = require_identity();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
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
    const ctx = stringify.createStringifyContext(doc, options);
    const { commentString } = ctx.options;
    if (doc.commentBefore) {
      if (lines.length !== 1)
        lines.unshift("");
      const cs = commentString(doc.commentBefore);
      lines.unshift(stringifyComment.indentComment(cs, ""));
    }
    let chompKeep = false;
    let contentComment = null;
    if (doc.contents) {
      if (identity.isNode(doc.contents)) {
        if (doc.contents.spaceBefore && hasDirectives)
          lines.push("");
        if (doc.contents.commentBefore) {
          const cs = commentString(doc.contents.commentBefore);
          lines.push(stringifyComment.indentComment(cs, ""));
        }
        ctx.forceBlockIndent = !!doc.comment;
        contentComment = doc.contents.comment;
      }
      const onChompKeep = contentComment ? undefined : () => chompKeep = true;
      let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
      if (contentComment)
        body += stringifyComment.lineComment(body, "", commentString(contentComment));
      if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
        lines[lines.length - 1] = `--- ${body}`;
      } else
        lines.push(body);
    } else {
      lines.push(stringify.stringify(doc.contents, ctx));
    }
    if (doc.directives?.docEnd) {
      if (doc.comment) {
        const cs = commentString(doc.comment);
        if (cs.includes(`
`)) {
          lines.push("...");
          lines.push(stringifyComment.indentComment(cs, ""));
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
        lines.push(stringifyComment.indentComment(commentString(dc), ""));
      }
    }
    return lines.join(`
`) + `
`;
  }
  exports.stringifyDocument = stringifyDocument;
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS(function(exports) {
  var Alias = require_Alias();
  var Collection = require_Collection();
  var identity = require_identity();
  var Pair = require_Pair();
  var toJS = require_toJS();
  var Schema = require_Schema();
  var stringifyDocument = require_stringifyDocument();
  var anchors = require_anchors();
  var applyReviver = require_applyReviver();
  var createNode = require_createNode();
  var directives = require_directives();

  class Document {
    constructor(value, replacer, options) {
      this.commentBefore = null;
      this.comment = null;
      this.errors = [];
      this.warnings = [];
      Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === undefined && replacer) {
        options = replacer;
        replacer = undefined;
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
        this.directives = new directives.Directives({ version });
      this.setSchema(version, options);
      this.contents = value === undefined ? null : this.createNode(value, _replacer, options);
    }
    clone() {
      const copy = Object.create(Document.prototype, {
        [identity.NODE_TYPE]: { value: identity.DOC }
      });
      copy.commentBefore = this.commentBefore;
      copy.comment = this.comment;
      copy.errors = this.errors.slice();
      copy.warnings = this.warnings.slice();
      copy.options = Object.assign({}, this.options);
      if (this.directives)
        copy.directives = this.directives.clone();
      copy.schema = this.schema.clone();
      copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    add(value) {
      if (assertCollection(this.contents))
        this.contents.add(value);
    }
    addIn(path, value) {
      if (assertCollection(this.contents))
        this.contents.addIn(path, value);
    }
    createAlias(node, name) {
      if (!node.anchor) {
        const prev = anchors.anchorNames(this);
        node.anchor = !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
      }
      return new Alias.Alias(node.anchor);
    }
    createNode(value, replacer, options) {
      let _replacer = undefined;
      if (typeof replacer === "function") {
        value = replacer.call({ "": value }, "", value);
        _replacer = replacer;
      } else if (Array.isArray(replacer)) {
        const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
        const asStr = replacer.filter(keyToStr).map(String);
        if (asStr.length > 0)
          replacer = replacer.concat(asStr);
        _replacer = replacer;
      } else if (options === undefined && replacer) {
        options = replacer;
        replacer = undefined;
      }
      const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
      const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(this, anchorPrefix || "a");
      const ctx = {
        aliasDuplicateObjects: aliasDuplicateObjects ?? true,
        keepUndefined: keepUndefined ?? false,
        onAnchor,
        onTagObj,
        replacer: _replacer,
        schema: this.schema,
        sourceObjects
      };
      const node = createNode.createNode(value, tag, ctx);
      if (flow && identity.isCollection(node))
        node.flow = true;
      setAnchors();
      return node;
    }
    createPair(key, value, options = {}) {
      const k = this.createNode(key, null, options);
      const v = this.createNode(value, null, options);
      return new Pair.Pair(k, v);
    }
    delete(key) {
      return assertCollection(this.contents) ? this.contents.delete(key) : false;
    }
    deleteIn(path) {
      if (Collection.isEmptyPath(path)) {
        if (this.contents == null)
          return false;
        this.contents = null;
        return true;
      }
      return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
    }
    get(key, keepScalar) {
      return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : undefined;
    }
    getIn(path, keepScalar) {
      if (Collection.isEmptyPath(path))
        return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
      return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : undefined;
    }
    has(key) {
      return identity.isCollection(this.contents) ? this.contents.has(key) : false;
    }
    hasIn(path) {
      if (Collection.isEmptyPath(path))
        return this.contents !== undefined;
      return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
    }
    set(key, value) {
      if (this.contents == null) {
        this.contents = Collection.collectionFromPath(this.schema, [key], value);
      } else if (assertCollection(this.contents)) {
        this.contents.set(key, value);
      }
    }
    setIn(path, value) {
      if (Collection.isEmptyPath(path)) {
        this.contents = value;
      } else if (this.contents == null) {
        this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
      } else if (assertCollection(this.contents)) {
        this.contents.setIn(path, value);
      }
    }
    setSchema(version, options = {}) {
      if (typeof version === "number")
        version = String(version);
      let opt;
      switch (version) {
        case "1.1":
          if (this.directives)
            this.directives.yaml.version = "1.1";
          else
            this.directives = new directives.Directives({ version: "1.1" });
          opt = { resolveKnownTags: false, schema: "yaml-1.1" };
          break;
        case "1.2":
        case "next":
          if (this.directives)
            this.directives.yaml.version = version;
          else
            this.directives = new directives.Directives({ version });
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
        this.schema = new Schema.Schema(Object.assign(opt, options));
      else
        throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
    }
    toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
      const ctx = {
        anchors: new Map,
        doc: this,
        keep: !json,
        mapAsMap: mapAsMap === true,
        mapKeyWarned: false,
        maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
      };
      const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
      if (typeof onAnchor === "function")
        for (const { count, res } of ctx.anchors.values())
          onAnchor(res, count);
      return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
    }
    toJSON(jsonArg, onAnchor) {
      return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
    }
    toString(options = {}) {
      if (this.errors.length > 0)
        throw new Error("Document with errors cannot be stringified");
      if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
        const s = JSON.stringify(options.indent);
        throw new Error(`"indent" option must be a positive integer, not ${s}`);
      }
      return stringifyDocument.stringifyDocument(this, options);
    }
  }
  function assertCollection(contents) {
    if (identity.isCollection(contents))
      return true;
    throw new Error("Expected a YAML collection as document contents");
  }
  exports.Document = Document;
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS(function(exports) {
  class YAMLError extends Error {
    constructor(name, pos, code, message) {
      super();
      this.name = name;
      this.code = code;
      this.message = message;
      this.pos = pos;
    }
  }

  class YAMLParseError extends YAMLError {
    constructor(pos, code, message) {
      super("YAMLParseError", pos, code, message);
    }
  }

  class YAMLWarning extends YAMLError {
    constructor(pos, code, message) {
      super("YAMLWarning", pos, code, message);
    }
  }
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
      lineStr = "…" + lineStr.substring(trimStart);
      ci -= trimStart - 1;
    }
    if (lineStr.length > 80)
      lineStr = lineStr.substring(0, 79) + "…";
    if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
      let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
      if (prev.length > 80)
        prev = prev.substring(0, 79) + `…
`;
      lineStr = prev + lineStr;
    }
    if (/[^ ]/.test(lineStr)) {
      let count = 1;
      const end = error.linePos[1];
      if (end?.line === line && end.col > col) {
        count = Math.max(1, Math.min(end.col - col, 80 - ci));
      }
      const pointer = " ".repeat(ci) + "^".repeat(count);
      error.message += `:

${lineStr}
${pointer}
`;
    }
  };
  exports.YAMLError = YAMLError;
  exports.YAMLParseError = YAMLParseError;
  exports.YAMLWarning = YAMLWarning;
  exports.prettifyError = prettifyError;
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS(function(exports) {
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
    let start = null;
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
          if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("\t")) {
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
          start ?? (start = token.offset);
          atNewline = false;
          hasSpace = false;
          reqSpace = true;
          break;
        case "tag": {
          if (tag)
            onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
          tag = token;
          start ?? (start = token.offset);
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
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
          atNewline = false;
          hasSpace = false;
      }
    }
    const last = tokens[tokens.length - 1];
    const end = last ? last.offset + last.source.length : offset;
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
      end,
      start: start ?? end
    };
  }
  exports.resolveProps = resolveProps;
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS(function(exports) {
  function containsNewline(key) {
    if (!key)
      return null;
    switch (key.type) {
      case "alias":
      case "scalar":
      case "double-quoted-scalar":
      case "single-quoted-scalar":
        if (key.source.includes(`
`))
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
  exports.containsNewline = containsNewline;
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS(function(exports) {
  var utilContainsNewline = require_util_contains_newline();
  function flowIndentCheck(indent, fc, onError) {
    if (fc?.type === "flow-collection") {
      const end = fc.end[0];
      if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
        const msg = "Flow end indicator should be more indented than parent";
        onError(end, "BAD_INDENT", msg, true);
      }
    }
  }
  exports.flowIndentCheck = flowIndentCheck;
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS(function(exports) {
  var identity = require_identity();
  function mapIncludes(ctx, items, search) {
    const { uniqueKeys } = ctx.options;
    if (uniqueKeys === false)
      return false;
    const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
    return items.some((pair) => isEqual(pair.key, search));
  }
  exports.mapIncludes = mapIncludes;
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS(function(exports) {
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();
  var resolveProps = require_resolve_props();
  var utilContainsNewline = require_util_contains_newline();
  var utilFlowIndentCheck = require_util_flow_indent_check();
  var utilMapIncludes = require_util_map_includes();
  var startColMsg = "All mapping items must start at the same column";
  function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
    const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
    const map = new NodeClass(ctx.schema);
    if (ctx.atRoot)
      ctx.atRoot = false;
    let offset = bm.offset;
    let commentEnd = null;
    for (const collItem of bm.items) {
      const { start, key, sep, value } = collItem;
      const keyProps = resolveProps.resolveProps(start, {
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
            if (map.comment)
              map.comment += `
` + keyProps.comment;
            else
              map.comment = keyProps.comment;
          }
          continue;
        }
        if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
          onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
        }
      } else if (keyProps.found?.indent !== bm.indent) {
        onError(offset, "BAD_INDENT", startColMsg);
      }
      ctx.atKey = true;
      const keyStart = keyProps.end;
      const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
      if (ctx.schema.compat)
        utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
      ctx.atKey = false;
      if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
        onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
      const valueProps = resolveProps.resolveProps(sep ?? [], {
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
        const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
        offset = valueNode.range[2];
        const pair = new Pair.Pair(keyNode, valueNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        map.items.push(pair);
      } else {
        if (implicitKey)
          onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
        if (valueProps.comment) {
          if (keyNode.comment)
            keyNode.comment += `
` + valueProps.comment;
          else
            keyNode.comment = valueProps.comment;
        }
        const pair = new Pair.Pair(keyNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        map.items.push(pair);
      }
    }
    if (commentEnd && commentEnd < offset)
      onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
    map.range = [bm.offset, offset, commentEnd ?? offset];
    return map;
  }
  exports.resolveBlockMap = resolveBlockMap;
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS(function(exports) {
  var YAMLSeq = require_YAMLSeq();
  var resolveProps = require_resolve_props();
  var utilFlowIndentCheck = require_util_flow_indent_check();
  function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
    const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
    const seq = new NodeClass(ctx.schema);
    if (ctx.atRoot)
      ctx.atRoot = false;
    if (ctx.atKey)
      ctx.atKey = false;
    let offset = bs.offset;
    let commentEnd = null;
    for (const { start, value } of bs.items) {
      const props = resolveProps.resolveProps(start, {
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
            seq.comment = props.comment;
          continue;
        }
      }
      const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
      if (ctx.schema.compat)
        utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
      offset = node.range[2];
      seq.items.push(node);
    }
    seq.range = [bs.offset, offset, commentEnd ?? offset];
    return seq;
  }
  exports.resolveBlockSeq = resolveBlockSeq;
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS(function(exports) {
  function resolveEnd(end, offset, reqSpace, onError) {
    let comment = "";
    if (end) {
      let hasSpace = false;
      let sep = "";
      for (const token of end) {
        const { source, type } = token;
        switch (type) {
          case "space":
            hasSpace = true;
            break;
          case "comment": {
            if (reqSpace && !hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += sep + cb;
            sep = "";
            break;
          }
          case "newline":
            if (comment)
              sep += source;
            hasSpace = true;
            break;
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
        }
        offset += source.length;
      }
    }
    return { comment, offset };
  }
  exports.resolveEnd = resolveEnd;
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS(function(exports) {
  var identity = require_identity();
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var resolveEnd = require_resolve_end();
  var resolveProps = require_resolve_props();
  var utilContainsNewline = require_util_contains_newline();
  var utilMapIncludes = require_util_map_includes();
  var blockMsg = "Block collections are not allowed within flow collections";
  var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
  function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
    const isMap = fc.start.source === "{";
    const fcName = isMap ? "flow map" : "flow sequence";
    const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
    const coll = new NodeClass(ctx.schema);
    coll.flow = true;
    const atRoot = ctx.atRoot;
    if (atRoot)
      ctx.atRoot = false;
    if (ctx.atKey)
      ctx.atKey = false;
    let offset = fc.offset + fc.start.source.length;
    for (let i = 0;i < fc.items.length; ++i) {
      const collItem = fc.items[i];
      const { start, key, sep, value } = collItem;
      const props = resolveProps.resolveProps(start, {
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
              coll.comment += `
` + props.comment;
            else
              coll.comment = props.comment;
          }
          offset = props.end;
          continue;
        }
        if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
          onError(key, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
      }
      if (i === 0) {
        if (props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
      } else {
        if (!props.comma)
          onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
        if (props.comment) {
          let prevItemComment = "";
          loop:
            for (const st of start) {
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
            if (identity.isPair(prev))
              prev = prev.value ?? prev.key;
            if (prev.comment)
              prev.comment += `
` + prevItemComment;
            else
              prev.comment = prevItemComment;
            props.comment = props.comment.substring(prevItemComment.length + 1);
          }
        }
      }
      if (!isMap && !sep && !props.found) {
        const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
        coll.items.push(valueNode);
        offset = valueNode.range[2];
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else {
        ctx.atKey = true;
        const keyStart = props.end;
        const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
        if (isBlock(key))
          onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
        ctx.atKey = false;
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          flow: fcName,
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (valueProps.found) {
          if (!isMap && !props.found && ctx.options.strict) {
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
        const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
        if (valueNode) {
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else if (valueProps.comment) {
          if (keyNode.comment)
            keyNode.comment += `
` + valueProps.comment;
          else
            keyNode.comment = valueProps.comment;
        }
        const pair = new Pair.Pair(keyNode, valueNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        if (isMap) {
          const map = coll;
          if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
            onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
          map.items.push(pair);
        } else {
          const map = new YAMLMap.YAMLMap(ctx.schema);
          map.flow = true;
          map.items.push(pair);
          const endRange = (valueNode ?? keyNode).range;
          map.range = [keyNode.range[0], endRange[1], endRange[2]];
          coll.items.push(map);
        }
        offset = valueNode ? valueNode.range[2] : valueProps.end;
      }
    }
    const expectedEnd = isMap ? "}" : "]";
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
      const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
      if (end.comment) {
        if (coll.comment)
          coll.comment += `
` + end.comment;
        else
          coll.comment = end.comment;
      }
      coll.range = [fc.offset, cePos, end.offset];
    } else {
      coll.range = [fc.offset, cePos, cePos];
    }
    return coll;
  }
  exports.resolveFlowCollection = resolveFlowCollection;
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS(function(exports) {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var resolveBlockMap = require_resolve_block_map();
  var resolveBlockSeq = require_resolve_block_seq();
  var resolveFlowCollection = require_resolve_flow_collection();
  function resolveCollection(CN, ctx, token, onError, tagName, tag) {
    const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
    const Coll = coll.constructor;
    if (tagName === "!" || tagName === Coll.tagName) {
      coll.tag = Coll.tagName;
      return coll;
    }
    if (tagName)
      coll.tag = tagName;
    return coll;
  }
  function composeCollection(CN, ctx, token, props, onError) {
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
    if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
      return resolveCollection(CN, ctx, token, onError, tagName);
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
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
    }
    const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
    const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
    const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
    node.range = coll.range;
    node.tag = tagName;
    if (tag?.format)
      node.format = tag.format;
    return node;
  }
  exports.composeCollection = composeCollection;
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  function resolveBlockScalar(ctx, scalar, onError) {
    const start = scalar.offset;
    const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
    if (!header)
      return { value: "", type: null, comment: "", range: [start, start, start] };
    const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
    const lines = scalar.source ? splitLines(scalar.source) : [];
    let chompStart = lines.length;
    for (let i = lines.length - 1;i >= 0; --i) {
      const content = lines[i][1];
      if (content === "" || content === "\r")
        chompStart = i;
      else
        break;
    }
    if (chompStart === 0) {
      const value = header.chomp === "+" && lines.length > 0 ? `
`.repeat(Math.max(1, lines.length - 1)) : "";
      let end = start + header.length;
      if (scalar.source)
        end += scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    let trimIndent = scalar.indent + header.indent;
    let offset = scalar.offset + header.length;
    let contentStart = 0;
    for (let i = 0;i < chompStart; ++i) {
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
    for (let i = lines.length - 1;i >= chompStart; --i) {
      if (lines[i][0].length > trimIndent)
        chompStart = i + 1;
    }
    let value = "";
    let sep = "";
    let prevMoreIndented = false;
    for (let i = 0;i < contentStart; ++i)
      value += lines[i][0].slice(trimIndent) + `
`;
    for (let i = contentStart;i < chompStart; ++i) {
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
      if (type === Scalar.Scalar.BLOCK_LITERAL) {
        value += sep + indent.slice(trimIndent) + content;
        sep = `
`;
      } else if (indent.length > trimIndent || content[0] === "\t") {
        if (sep === " ")
          sep = `
`;
        else if (!prevMoreIndented && sep === `
`)
          sep = `

`;
        value += sep + indent.slice(trimIndent) + content;
        sep = `
`;
        prevMoreIndented = true;
      } else if (content === "") {
        if (sep === `
`)
          value += `
`;
        else
          sep = `
`;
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
        for (let i = chompStart;i < lines.length; ++i)
          value += `
` + lines[i][0].slice(trimIndent);
        if (value[value.length - 1] !== `
`)
          value += `
`;
        break;
      default:
        value += `
`;
    }
    const end = start + header.length + scalar.source.length;
    return { value, type, comment: header.comment, range: [start, end, end] };
  }
  function parseBlockScalarHeader({ offset, props }, strict, onError) {
    if (props[0].type !== "block-scalar-header") {
      onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
      return null;
    }
    const { source } = props[0];
    const mode = source[0];
    let indent = 0;
    let chomp = "";
    let error = -1;
    for (let i = 1;i < source.length; ++i) {
      const ch = source[i];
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
      onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
    let hasSpace = false;
    let comment = "";
    let length = source.length;
    for (let i = 1;i < props.length; ++i) {
      const token = props[i];
      switch (token.type) {
        case "space":
          hasSpace = true;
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
  function splitLines(source) {
    const split = source.split(/\n( *)/);
    const first = split[0];
    const m = first.match(/^( *)/);
    const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
    const lines = [line0];
    for (let i = 1;i < split.length; i += 2)
      lines.push([split[i], split[i + 1]]);
    return lines;
  }
  exports.resolveBlockScalar = resolveBlockScalar;
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var resolveEnd = require_resolve_end();
  function resolveFlowScalar(scalar, strict, onError) {
    const { offset, type, source, end } = scalar;
    let _type;
    let value;
    const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
    switch (type) {
      case "scalar":
        _type = Scalar.Scalar.PLAIN;
        value = plainValue(source, _onError);
        break;
      case "single-quoted-scalar":
        _type = Scalar.Scalar.QUOTE_SINGLE;
        value = singleQuotedValue(source, _onError);
        break;
      case "double-quoted-scalar":
        _type = Scalar.Scalar.QUOTE_DOUBLE;
        value = doubleQuotedValue(source, _onError);
        break;
      default:
        onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
        return {
          value: "",
          type: null,
          comment: "",
          range: [offset, offset + source.length, offset + source.length]
        };
    }
    const valueEnd = offset + source.length;
    const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
    return {
      value,
      type: _type,
      comment: re.comment,
      range: [offset, valueEnd, re.offset]
    };
  }
  function plainValue(source, onError) {
    let badChar = "";
    switch (source[0]) {
      case "\t":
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
        badChar = `block scalar indicator ${source[0]}`;
        break;
      }
      case "@":
      case "`": {
        badChar = `reserved character ${source[0]}`;
        break;
      }
    }
    if (badChar)
      onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
    return unfoldLines(source);
  }
  function singleQuotedValue(source, onError) {
    if (source[source.length - 1] !== "'" || source.length === 1)
      onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
    return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
  }
  function unfoldLines(source) {
    const line = /(.*?)\r?\n/sy;
    let match = line.exec(source);
    if (!match)
      return source;
    let trimEnd, trimBoth;
    try {
      trimEnd = new RegExp("(?<![ \t])[ \t]+$");
      trimBoth = new RegExp("^[ \t]+|(?<![ \t])[ \t]+$", "g");
    } catch {
      trimEnd = /[ \t]+$/;
      trimBoth = /^[ \t]+|[ \t]+$/g;
    }
    let res = match[1].replace(trimEnd, "");
    let sep = " ";
    let pos = line.lastIndex;
    while (match = line.exec(source)) {
      const lm = match[1].replace(trimBoth, "");
      if (lm === "") {
        if (sep === `
`)
          res += sep;
        else
          sep = `
`;
      } else {
        res += sep + lm;
        sep = " ";
      }
      pos = line.lastIndex;
    }
    const last = /[ \t]*(.*)/sy;
    last.lastIndex = pos;
    match = last.exec(source);
    return res + sep + (match?.[1] ?? "");
  }
  function doubleQuotedValue(source, onError) {
    let res = "";
    for (let i = 1;i < source.length - 1; ++i) {
      const ch = source[i];
      if (ch === "\r" && source[i + 1] === `
`)
        continue;
      if (ch === `
`) {
        const { fold, offset } = foldNewline(source, i);
        res += fold;
        i = offset;
      } else if (ch === "\\") {
        let next = source[++i];
        const cc = escapeCodes[next];
        if (cc)
          res += cc;
        else if (next === `
`) {
          next = source[i + 1];
          while (next === " " || next === "\t")
            next = source[++i + 1];
        } else if (next === "\r" && source[i + 1] === `
`) {
          next = source[++i + 1];
          while (next === " " || next === "\t")
            next = source[++i + 1];
        } else if (next === "x" || next === "u" || next === "U") {
          const length = next === "x" ? 2 : next === "u" ? 4 : 8;
          res += parseCharCode(source, i + 1, length, onError);
          i += length;
        } else {
          const raw = source.substr(i - 1, 2);
          onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
          res += raw;
        }
      } else if (ch === " " || ch === "\t") {
        const wsStart = i;
        let next = source[i + 1];
        while (next === " " || next === "\t")
          next = source[++i + 1];
        if (next !== `
` && !(next === "\r" && source[i + 2] === `
`))
          res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
      } else {
        res += ch;
      }
    }
    if (source[source.length - 1] !== '"' || source.length === 1)
      onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
    return res;
  }
  function foldNewline(source, offset) {
    let fold = "";
    let ch = source[offset + 1];
    while (ch === " " || ch === "\t" || ch === `
` || ch === "\r") {
      if (ch === "\r" && source[offset + 2] !== `
`)
        break;
      if (ch === `
`)
        fold += `
`;
      offset += 1;
      ch = source[offset + 1];
    }
    if (!fold)
      fold = " ";
    return { fold, offset };
  }
  var escapeCodes = {
    "0": "\x00",
    a: "\x07",
    b: "\b",
    e: "\x1B",
    f: "\f",
    n: `
`,
    r: "\r",
    t: "\t",
    v: "\v",
    N: "",
    _: " ",
    L: "\u2028",
    P: "\u2029",
    " ": " ",
    '"': '"',
    "/": "/",
    "\\": "\\",
    "\t": "\t"
  };
  function parseCharCode(source, offset, length, onError) {
    const cc = source.substr(offset, length);
    const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
    const code = ok ? parseInt(cc, 16) : NaN;
    try {
      return String.fromCodePoint(code);
    } catch {
      const raw = source.substr(offset - 2, length + 2);
      onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
      return raw;
    }
  }
  exports.resolveFlowScalar = resolveFlowScalar;
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS(function(exports) {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var resolveBlockScalar = require_resolve_block_scalar();
  var resolveFlowScalar = require_resolve_flow_scalar();
  function composeScalar(ctx, token, tagToken, onError) {
    const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
    const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
    let tag;
    if (ctx.options.stringKeys && ctx.atKey) {
      tag = ctx.schema[identity.SCALAR];
    } else if (tagName)
      tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
    else if (token.type === "scalar")
      tag = findScalarTagByTest(ctx, value, token, onError);
    else
      tag = ctx.schema[identity.SCALAR];
    let scalar;
    try {
      const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
      scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
      scalar = new Scalar.Scalar(value);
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
  function findScalarTagByName(schema, value, tagName, tagToken, onError) {
    if (tagName === "!")
      return schema[identity.SCALAR];
    const matchWithTest = [];
    for (const tag of schema.tags) {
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
    const kt = schema.knownTags[tagName];
    if (kt && !kt.collection) {
      schema.tags.push(Object.assign({}, kt, { default: false, test: undefined }));
      return kt;
    }
    onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
    return schema[identity.SCALAR];
  }
  function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
    const tag = schema.tags.find((tag) => (tag.default === true || atKey && tag.default === "key") && tag.test?.test(value)) || schema[identity.SCALAR];
    if (schema.compat) {
      const compat = schema.compat.find((tag) => tag.default && tag.test?.test(value)) ?? schema[identity.SCALAR];
      if (tag.tag !== compat.tag) {
        const ts = directives.tagString(tag.tag);
        const cs = directives.tagString(compat.tag);
        const msg = `Value may be parsed as either ${ts} or ${cs}`;
        onError(token, "TAG_RESOLVE_FAILED", msg, true);
      }
    }
    return tag;
  }
  exports.composeScalar = composeScalar;
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS(function(exports) {
  function emptyScalarPosition(offset, before, pos) {
    if (before) {
      pos ?? (pos = before.length);
      for (let i = pos - 1;i >= 0; --i) {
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
  exports.emptyScalarPosition = emptyScalarPosition;
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS(function(exports) {
  var Alias = require_Alias();
  var identity = require_identity();
  var composeCollection = require_compose_collection();
  var composeScalar = require_compose_scalar();
  var resolveEnd = require_resolve_end();
  var utilEmptyScalarPosition = require_util_empty_scalar_position();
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
        node = composeScalar.composeScalar(ctx, token, tag, onError);
        if (anchor)
          node.anchor = anchor.source.substring(1);
        break;
      case "block-map":
      case "block-seq":
      case "flow-collection":
        try {
          node = composeCollection.composeCollection(CN, ctx, token, props, onError);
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
    node ?? (node = composeEmptyNode(ctx, token.offset, undefined, null, props, onError));
    if (anchor && node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
    if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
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
  function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
    const token = {
      type: "scalar",
      offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
      indent: -1,
      source: ""
    };
    const node = composeScalar.composeScalar(ctx, token, tag, onError);
    if (anchor) {
      node.anchor = anchor.source.substring(1);
      if (node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
    }
    if (spaceBefore)
      node.spaceBefore = true;
    if (comment) {
      node.comment = comment;
      node.range[2] = end;
    }
    return node;
  }
  function composeAlias({ options }, { offset, source, end }, onError) {
    const alias = new Alias.Alias(source.substring(1));
    if (alias.source === "")
      onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
    if (alias.source.endsWith(":"))
      onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
    const valueEnd = offset + source.length;
    const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
    alias.range = [offset, valueEnd, re.offset];
    if (re.comment)
      alias.comment = re.comment;
    return alias;
  }
  exports.composeEmptyNode = composeEmptyNode;
  exports.composeNode = composeNode;
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS(function(exports) {
  var Document = require_Document();
  var composeNode = require_compose_node();
  var resolveEnd = require_resolve_end();
  var resolveProps = require_resolve_props();
  function composeDoc(options, directives, { offset, start, value, end }, onError) {
    const opts = Object.assign({ _directives: directives }, options);
    const doc = new Document.Document(undefined, opts);
    const ctx = {
      atKey: false,
      atRoot: true,
      directives: doc.directives,
      options: doc.options,
      schema: doc.schema
    };
    const props = resolveProps.resolveProps(start, {
      indicator: "doc-start",
      next: value ?? end?.[0],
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
    doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
    const contentEnd = doc.contents.range[2];
    const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
    if (re.comment)
      doc.comment = re.comment;
    doc.range = [offset, contentEnd, re.offset];
    return doc;
  }
  exports.composeDoc = composeDoc;
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS(function(exports) {
  var node_process = __require("process");
  var directives = require_directives();
  var Document = require_Document();
  var errors = require_errors();
  var identity = require_identity();
  var composeDoc = require_compose_doc();
  var resolveEnd = require_resolve_end();
  function getErrorPos(src) {
    if (typeof src === "number")
      return [src, src + 1];
    if (Array.isArray(src))
      return src.length === 2 ? src : [src[0], src[1]];
    const { offset, source } = src;
    return [offset, offset + (typeof source === "string" ? source.length : 1)];
  }
  function parsePrelude(prelude) {
    let comment = "";
    let atComment = false;
    let afterEmptyLine = false;
    for (let i = 0;i < prelude.length; ++i) {
      const source = prelude[i];
      switch (source[0]) {
        case "#":
          comment += (comment === "" ? "" : afterEmptyLine ? `

` : `
`) + (source.substring(1) || " ");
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

  class Composer {
    constructor(options = {}) {
      this.doc = null;
      this.atDirectives = false;
      this.prelude = [];
      this.errors = [];
      this.warnings = [];
      this.onError = (source, code, message, warning) => {
        const pos = getErrorPos(source);
        if (warning)
          this.warnings.push(new errors.YAMLWarning(pos, code, message));
        else
          this.errors.push(new errors.YAMLParseError(pos, code, message));
      };
      this.directives = new directives.Directives({ version: options.version || "1.2" });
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
        } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
          let it = dc.items[0];
          if (identity.isPair(it))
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
        for (let i = 0;i < this.errors.length; ++i)
          doc.errors.push(this.errors[i]);
        for (let i = 0;i < this.warnings.length; ++i)
          doc.warnings.push(this.warnings[i]);
      } else {
        doc.errors = this.errors;
        doc.warnings = this.warnings;
      }
      this.prelude = [];
      this.errors = [];
      this.warnings = [];
    }
    streamInfo() {
      return {
        comment: parsePrelude(this.prelude).comment,
        directives: this.directives,
        errors: this.errors,
        warnings: this.warnings
      };
    }
    *compose(tokens, forceDoc = false, endOffset = -1) {
      for (const token of tokens)
        yield* this.next(token);
      yield* this.end(forceDoc, endOffset);
    }
    *next(token) {
      if (node_process.env.LOG_STREAM)
        console.dir(token, { depth: null });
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
          const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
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
          const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
          if (this.atDirectives || !this.doc)
            this.errors.push(error);
          else
            this.doc.errors.push(error);
          break;
        }
        case "doc-end": {
          if (!this.doc) {
            const msg = "Unexpected doc-end without preceding document";
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
            break;
          }
          this.doc.directives.docEnd = true;
          const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
          this.decorate(this.doc, true);
          if (end.comment) {
            const dc = this.doc.comment;
            this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
          }
          this.doc.range[2] = end.offset;
          break;
        }
        default:
          this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
      }
    }
    *end(forceDoc = false, endOffset = -1) {
      if (this.doc) {
        this.decorate(this.doc, true);
        yield this.doc;
        this.doc = null;
      } else if (forceDoc) {
        const opts = Object.assign({ _directives: this.directives }, this.options);
        const doc = new Document.Document(undefined, opts);
        if (this.atDirectives)
          this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
        doc.range = [0, endOffset, endOffset];
        this.decorate(doc, false);
        yield doc;
      }
    }
  }
  exports.Composer = Composer;
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS(function(exports) {
  var resolveBlockScalar = require_resolve_block_scalar();
  var resolveFlowScalar = require_resolve_flow_scalar();
  var errors = require_errors();
  var stringifyString = require_stringifyString();
  function resolveAsScalar(token, strict = true, onError) {
    if (token) {
      const _onError = (pos, code, message) => {
        const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
        if (onError)
          onError(offset, code, message);
        else
          throw new errors.YAMLParseError([offset, offset + 1], code, message);
      };
      switch (token.type) {
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
        case "block-scalar":
          return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
      }
    }
    return null;
  }
  function createScalarToken(value, context) {
    const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
    const source = stringifyString.stringifyString({ type, value }, {
      implicitKey,
      indent: indent > 0 ? " ".repeat(indent) : "",
      inFlow,
      options: { blockQuote: true, lineWidth: -1 }
    });
    const end = context.end ?? [
      { type: "newline", offset: -1, indent, source: `
` }
    ];
    switch (source[0]) {
      case "|":
      case ">": {
        const he = source.indexOf(`
`);
        const head = source.substring(0, he);
        const body = source.substring(he + 1) + `
`;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, end))
          props.push({ type: "newline", offset: -1, indent, source: `
` });
        return { type: "block-scalar", offset, indent, props, source: body };
      }
      case '"':
        return { type: "double-quoted-scalar", offset, indent, source, end };
      case "'":
        return { type: "single-quoted-scalar", offset, indent, source, end };
      default:
        return { type: "scalar", offset, indent, source, end };
    }
  }
  function setScalarValue(token, value, context = {}) {
    let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
    let indent = "indent" in token ? token.indent : null;
    if (afterKey && typeof indent === "number")
      indent += 2;
    if (!type)
      switch (token.type) {
        case "single-quoted-scalar":
          type = "QUOTE_SINGLE";
          break;
        case "double-quoted-scalar":
          type = "QUOTE_DOUBLE";
          break;
        case "block-scalar": {
          const header = token.props[0];
          if (header.type !== "block-scalar-header")
            throw new Error("Invalid block scalar header");
          type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
          break;
        }
        default:
          type = "PLAIN";
      }
    const source = stringifyString.stringifyString({ type, value }, {
      implicitKey: implicitKey || indent === null,
      indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
      inFlow,
      options: { blockQuote: true, lineWidth: -1 }
    });
    switch (source[0]) {
      case "|":
      case ">":
        setBlockScalarValue(token, source);
        break;
      case '"':
        setFlowScalarValue(token, source, "double-quoted-scalar");
        break;
      case "'":
        setFlowScalarValue(token, source, "single-quoted-scalar");
        break;
      default:
        setFlowScalarValue(token, source, "scalar");
    }
  }
  function setBlockScalarValue(token, source) {
    const he = source.indexOf(`
`);
    const head = source.substring(0, he);
    const body = source.substring(he + 1) + `
`;
    if (token.type === "block-scalar") {
      const header = token.props[0];
      if (header.type !== "block-scalar-header")
        throw new Error("Invalid block scalar header");
      header.source = head;
      token.source = body;
    } else {
      const { offset } = token;
      const indent = "indent" in token ? token.indent : -1;
      const props = [
        { type: "block-scalar-header", offset, indent, source: head }
      ];
      if (!addEndtoBlockProps(props, "end" in token ? token.end : undefined))
        props.push({ type: "newline", offset: -1, indent, source: `
` });
      for (const key of Object.keys(token))
        if (key !== "type" && key !== "offset")
          delete token[key];
      Object.assign(token, { type: "block-scalar", indent, props, source: body });
    }
  }
  function addEndtoBlockProps(props, end) {
    if (end)
      for (const st of end)
        switch (st.type) {
          case "space":
          case "comment":
            props.push(st);
            break;
          case "newline":
            props.push(st);
            return true;
        }
    return false;
  }
  function setFlowScalarValue(token, source, type) {
    switch (token.type) {
      case "scalar":
      case "double-quoted-scalar":
      case "single-quoted-scalar":
        token.type = type;
        token.source = source;
        break;
      case "block-scalar": {
        const end = token.props.slice(1);
        let oa = source.length;
        if (token.props[0].type === "block-scalar-header")
          oa -= token.props[0].source.length;
        for (const tok of end)
          tok.offset += oa;
        delete token.props;
        Object.assign(token, { type, source, end });
        break;
      }
      case "block-map":
      case "block-seq": {
        const offset = token.offset + source.length;
        const nl = { type: "newline", offset, indent: token.indent, source: `
` };
        delete token.items;
        Object.assign(token, { type, source, end: [nl] });
        break;
      }
      default: {
        const indent = "indent" in token ? token.indent : -1;
        const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type, indent, source, end });
      }
    }
  }
  exports.createScalarToken = createScalarToken;
  exports.resolveAsScalar = resolveAsScalar;
  exports.setScalarValue = setScalarValue;
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS(function(exports) {
  var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
  function stringifyToken(token) {
    switch (token.type) {
      case "block-scalar": {
        let res = "";
        for (const tok of token.props)
          res += stringifyToken(tok);
        return res + token.source;
      }
      case "block-map":
      case "block-seq": {
        let res = "";
        for (const item of token.items)
          res += stringifyItem(item);
        return res;
      }
      case "flow-collection": {
        let res = token.start.source;
        for (const item of token.items)
          res += stringifyItem(item);
        for (const st of token.end)
          res += st.source;
        return res;
      }
      case "document": {
        let res = stringifyItem(token);
        if (token.end)
          for (const st of token.end)
            res += st.source;
        return res;
      }
      default: {
        let res = token.source;
        if ("end" in token && token.end)
          for (const st of token.end)
            res += st.source;
        return res;
      }
    }
  }
  function stringifyItem({ start, key, sep, value }) {
    let res = "";
    for (const st of start)
      res += st.source;
    if (key)
      res += stringifyToken(key);
    if (sep)
      for (const st of sep)
        res += st.source;
    if (value)
      res += stringifyToken(value);
    return res;
  }
  exports.stringify = stringify;
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS(function(exports) {
  var BREAK = /* @__PURE__ */ Symbol("break visit");
  var SKIP = /* @__PURE__ */ Symbol("skip children");
  var REMOVE = /* @__PURE__ */ Symbol("remove item");
  function visit(cst, visitor) {
    if ("type" in cst && cst.type === "document")
      cst = { start: cst.start, value: cst.value };
    _visit(Object.freeze([]), cst, visitor);
  }
  visit.BREAK = BREAK;
  visit.SKIP = SKIP;
  visit.REMOVE = REMOVE;
  visit.itemAtPath = (cst, path) => {
    let item = cst;
    for (const [field, index] of path) {
      const tok = item?.[field];
      if (tok && "items" in tok) {
        item = tok.items[index];
      } else
        return;
    }
    return item;
  };
  visit.parentCollection = (cst, path) => {
    const parent = visit.itemAtPath(cst, path.slice(0, -1));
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
        for (let i = 0;i < token.items.length; ++i) {
          const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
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
  exports.visit = visit;
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS(function(exports) {
  var cstScalar = require_cst_scalar();
  var cstStringify = require_cst_stringify();
  var cstVisit = require_cst_visit();
  var BOM = "\uFEFF";
  var DOCUMENT = "\x02";
  var FLOW_END = "\x18";
  var SCALAR = "\x1F";
  var isCollection = (token) => !!token && "items" in token;
  var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
  function prettyToken(token) {
    switch (token) {
      case BOM:
        return "<BOM>";
      case DOCUMENT:
        return "<DOC>";
      case FLOW_END:
        return "<FLOW_END>";
      case SCALAR:
        return "<SCALAR>";
      default:
        return JSON.stringify(token);
    }
  }
  function tokenType(source) {
    switch (source) {
      case BOM:
        return "byte-order-mark";
      case DOCUMENT:
        return "doc-mode";
      case FLOW_END:
        return "flow-error-end";
      case SCALAR:
        return "scalar";
      case "---":
        return "doc-start";
      case "...":
        return "doc-end";
      case "":
      case `
`:
      case `\r
`:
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
    switch (source[0]) {
      case " ":
      case "\t":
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
  exports.createScalarToken = cstScalar.createScalarToken;
  exports.resolveAsScalar = cstScalar.resolveAsScalar;
  exports.setScalarValue = cstScalar.setScalarValue;
  exports.stringify = cstStringify.stringify;
  exports.visit = cstVisit.visit;
  exports.BOM = BOM;
  exports.DOCUMENT = DOCUMENT;
  exports.FLOW_END = FLOW_END;
  exports.SCALAR = SCALAR;
  exports.isCollection = isCollection;
  exports.isScalar = isScalar;
  exports.prettyToken = prettyToken;
  exports.tokenType = tokenType;
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS(function(exports) {
  var cst = require_cst();
  function isEmpty(ch) {
    switch (ch) {
      case undefined:
      case " ":
      case `
`:
      case "\r":
      case "\t":
        return true;
      default:
        return false;
    }
  }
  var hexDigits = new Set("0123456789ABCDEFabcdef");
  var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
  var flowIndicatorChars = new Set(",[]{}");
  var invalidAnchorChars = new Set(` ,[]{}
\r	`);
  var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);

  class Lexer {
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
    *lex(source, incomplete = false) {
      if (source) {
        if (typeof source !== "string")
          throw TypeError("source is not a string");
        this.buffer = this.buffer ? this.buffer + source : source;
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
      while (ch === " " || ch === "\t")
        ch = this.buffer[++i];
      if (!ch || ch === "#" || ch === `
`)
        return true;
      if (ch === "\r")
        return this.buffer[i + 1] === `
`;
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
          if (next === `
` || !next && !this.atEnd)
            return offset + indent + 1;
        }
        return ch === `
` || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
      }
      if (ch === "-" || ch === ".") {
        const dt = this.buffer.substr(offset, 3);
        if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
          return -1;
      }
      return offset;
    }
    getLine() {
      let end = this.lineEndPos;
      if (typeof end !== "number" || end !== -1 && end < this.pos) {
        end = this.buffer.indexOf(`
`, this.pos);
        this.lineEndPos = end;
      }
      if (end === -1)
        return this.atEnd ? this.buffer.substring(this.pos) : null;
      if (this.buffer[end - 1] === "\r")
        end -= 1;
      return this.buffer.substring(this.pos, end);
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
      if (line[0] === cst.BOM) {
        yield* this.pushCount(1);
        line = line.substring(1);
      }
      if (line[0] === "%") {
        let dirEnd = line.length;
        let cs = line.indexOf("#");
        while (cs !== -1) {
          const ch = line[cs - 1];
          if (ch === " " || ch === "\t") {
            dirEnd = cs - 1;
            break;
          } else {
            cs = line.indexOf("#", cs + 1);
          }
        }
        while (true) {
          const ch = line[dirEnd - 1];
          if (ch === " " || ch === "\t")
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
      yield cst.DOCUMENT;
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
        case undefined:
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
          yield cst.FLOW_END;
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
        case undefined:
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
        default:
          this.flowKey = false;
          return yield* this.parsePlainScalar();
      }
    }
    *parseQuotedScalar() {
      const quote = this.charAt(0);
      let end = this.buffer.indexOf(quote, this.pos + 1);
      if (quote === "'") {
        while (end !== -1 && this.buffer[end + 1] === "'")
          end = this.buffer.indexOf("'", end + 2);
      } else {
        while (end !== -1) {
          let n = 0;
          while (this.buffer[end - 1 - n] === "\\")
            n += 1;
          if (n % 2 === 0)
            break;
          end = this.buffer.indexOf('"', end + 1);
        }
      }
      const qb = this.buffer.substring(0, end);
      let nl = qb.indexOf(`
`, this.pos);
      if (nl !== -1) {
        while (nl !== -1) {
          const cs = this.continueScalar(nl + 1);
          if (cs === -1)
            break;
          nl = qb.indexOf(`
`, cs);
        }
        if (nl !== -1) {
          end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
        }
      }
      if (end === -1) {
        if (!this.atEnd)
          return this.setNext("quoted-scalar");
        end = this.buffer.length;
      }
      yield* this.pushToIndex(end + 1, false);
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
      loop:
        for (let i = this.pos;ch = this.buffer[i]; ++i) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case `
`:
              nl = i;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === `
`)
                break;
            }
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
          nl = this.buffer.indexOf(`
`, cs);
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
      if (ch === "\t") {
        while (ch === "\t" || ch === " " || ch === "\r" || ch === `
`)
          ch = this.buffer[++i];
        nl = i - 1;
      } else if (!this.blockScalarKeep) {
        do {
          let i = nl - 1;
          let ch = this.buffer[i];
          if (ch === "\r")
            ch = this.buffer[--i];
          const lastChar = i;
          while (ch === " ")
            ch = this.buffer[--i];
          if (ch === `
` && i >= this.pos && i + 1 + indent > lastChar)
            nl = i;
          else
            break;
        } while (true);
      }
      yield cst.SCALAR;
      yield* this.pushToIndex(nl + 1, true);
      return yield* this.parseLineStart();
    }
    *parsePlainScalar() {
      const inFlow = this.flowLevel > 0;
      let end = this.pos - 1;
      let i = this.pos - 1;
      let ch;
      while (ch = this.buffer[++i]) {
        if (ch === ":") {
          const next = this.buffer[i + 1];
          if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
            break;
          end = i;
        } else if (isEmpty(ch)) {
          let next = this.buffer[i + 1];
          if (ch === "\r") {
            if (next === `
`) {
              i += 1;
              ch = `
`;
              next = this.buffer[i + 1];
            } else
              end = i;
          }
          if (next === "#" || inFlow && flowIndicatorChars.has(next))
            break;
          if (ch === `
`) {
            const cs = this.continueScalar(i + 1);
            if (cs === -1)
              break;
            i = Math.max(i, cs - 2);
          }
        } else {
          if (inFlow && flowIndicatorChars.has(ch))
            break;
          end = i;
        }
      }
      if (!ch && !this.atEnd)
        return this.setNext("plain-scalar");
      yield cst.SCALAR;
      yield* this.pushToIndex(end + 1, true);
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
      loop:
        while (true) {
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
            case "?":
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
      if (ch === `
`)
        return yield* this.pushCount(1);
      else if (ch === "\r" && this.charAt(1) === `
`)
        return yield* this.pushCount(2);
      else
        return 0;
    }
    *pushSpaces(allowTabs) {
      let i = this.pos - 1;
      let ch;
      do {
        ch = this.buffer[++i];
      } while (ch === " " || allowTabs && ch === "\t");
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
  }
  exports.Lexer = Lexer;
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS(function(exports) {
  class LineCounter {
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
        const start = this.lineStarts[low - 1];
        return { line: low, col: offset - start + 1 };
      };
    }
  }
  exports.LineCounter = LineCounter;
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS(function(exports) {
  var node_process = __require("process");
  var cst = require_cst();
  var lexer = require_lexer();
  function includesToken(list, type) {
    for (let i = 0;i < list.length; ++i)
      if (list[i].type === type)
        return true;
    return false;
  }
  function findNonEmptyIndex(list) {
    for (let i = 0;i < list.length; ++i) {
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
      default:
        return [];
    }
  }
  function getFirstKeyStartProps(prev) {
    if (prev.length === 0)
      return [];
    let i = prev.length;
    loop:
      while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
    while (prev[++i]?.type === "space") {}
    return prev.splice(i, prev.length);
  }
  function arrayPushArray(target, source) {
    if (source.length < 1e5)
      Array.prototype.push.apply(target, source);
    else
      for (let i = 0;i < source.length; ++i)
        target.push(source[i]);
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

  class Parser {
    constructor(onNewLine) {
      this.atNewLine = true;
      this.atScalar = false;
      this.indent = 0;
      this.offset = 0;
      this.onKeyLine = false;
      this.stack = [];
      this.source = "";
      this.type = "";
      this.lexer = new lexer.Lexer;
      this.onNewLine = onNewLine;
    }
    *parse(source, incomplete = false) {
      if (this.onNewLine && this.offset === 0)
        this.onNewLine(0);
      for (const lexeme of this.lexer.lex(source, incomplete))
        yield* this.next(lexeme);
      if (!incomplete)
        yield* this.end();
    }
    *next(source) {
      this.source = source;
      if (node_process.env.LOG_TOKENS)
        console.log("|", cst.prettyToken(source));
      if (this.atScalar) {
        this.atScalar = false;
        yield* this.step();
        this.offset += source.length;
        return;
      }
      const type = cst.tokenType(source);
      if (!type) {
        const message = `Not a YAML token: ${source}`;
        yield* this.pop({ type: "error", offset: this.offset, message, source });
        this.offset += source.length;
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
              this.onNewLine(this.offset + source.length);
            break;
          case "space":
            if (this.atNewLine && source[0] === " ")
              this.indent += source.length;
            break;
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
            if (this.atNewLine)
              this.indent += source.length;
            break;
          case "doc-mode":
          case "flow-error-end":
            return;
          default:
            this.atNewLine = false;
        }
        this.offset += source.length;
      }
    }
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
        const start = getFirstKeyStartProps(prev);
        let sep;
        if (scalar.end) {
          sep = scalar.end;
          sep.push(this.sourceToken);
          delete scalar.end;
        } else
          sep = [this.sourceToken];
        const map = {
          type: "block-map",
          offset: scalar.offset,
          indent: scalar.indent,
          items: [{ start, key: scalar, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map;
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
            let nl = this.source.indexOf(`
`) + 1;
            while (nl !== 0) {
              this.onNewLine(this.offset + nl);
              nl = this.source.indexOf(`
`, nl) + 1;
            }
          }
          yield* this.pop();
          break;
        default:
          yield* this.pop();
          yield* this.step();
      }
    }
    *blockMap(map) {
      const it = map.items[map.items.length - 1];
      switch (this.type) {
        case "newline":
          this.onKeyLine = false;
          if (it.value) {
            const end = "end" in it.value ? it.value.end : undefined;
            const last = Array.isArray(end) ? end[end.length - 1] : undefined;
            if (last?.type === "comment")
              end?.push(this.sourceToken);
            else
              map.items.push({ start: [this.sourceToken] });
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            it.start.push(this.sourceToken);
          }
          return;
        case "space":
        case "comment":
          if (it.value) {
            map.items.push({ start: [this.sourceToken] });
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            if (this.atIndentedComment(it.start, map.indent)) {
              const prev = map.items[map.items.length - 2];
              const end = prev?.value?.end;
              if (Array.isArray(end)) {
                arrayPushArray(end, it.start);
                end.push(this.sourceToken);
                map.items.pop();
                return;
              }
            }
            it.start.push(this.sourceToken);
          }
          return;
      }
      if (this.indent >= map.indent) {
        const atMapIndent = !this.onKeyLine && this.indent === map.indent;
        const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
        let start = [];
        if (atNextItem && it.sep && !it.value) {
          const nl = [];
          for (let i = 0;i < it.sep.length; ++i) {
            const st = it.sep[i];
            switch (st.type) {
              case "newline":
                nl.push(i);
                break;
              case "space":
                break;
              case "comment":
                if (st.indent > map.indent)
                  nl.length = 0;
                break;
              default:
                nl.length = 0;
            }
          }
          if (nl.length >= 2)
            start = it.sep.splice(nl[1]);
        }
        switch (this.type) {
          case "anchor":
          case "tag":
            if (atNextItem || it.value) {
              start.push(this.sourceToken);
              map.items.push({ start });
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
              start.push(this.sourceToken);
              map.items.push({ start, explicitKey: true });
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
                  const start = getFirstKeyStartProps(it.start);
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                }
              } else if (it.value) {
                map.items.push({ start: [], key: null, sep: [this.sourceToken] });
              } else if (includesToken(it.sep, "map-value-ind")) {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start, key: null, sep: [this.sourceToken] }]
                });
              } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                const start = getFirstKeyStartProps(it.start);
                const key = it.key;
                const sep = it.sep;
                sep.push(this.sourceToken);
                delete it.key;
                delete it.sep;
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start, key, sep }]
                });
              } else if (start.length > 0) {
                it.sep = it.sep.concat(start, this.sourceToken);
              } else {
                it.sep.push(this.sourceToken);
              }
            } else {
              if (!it.sep) {
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              } else if (it.value || atNextItem) {
                map.items.push({ start, key: null, sep: [this.sourceToken] });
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
              map.items.push({ start, key: fs, sep: [] });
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
            const bv = this.startBlockValue(map);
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
                map.items.push({ start });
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
    *blockSequence(seq) {
      const it = seq.items[seq.items.length - 1];
      switch (this.type) {
        case "newline":
          if (it.value) {
            const end = "end" in it.value ? it.value.end : undefined;
            const last = Array.isArray(end) ? end[end.length - 1] : undefined;
            if (last?.type === "comment")
              end?.push(this.sourceToken);
            else
              seq.items.push({ start: [this.sourceToken] });
          } else
            it.start.push(this.sourceToken);
          return;
        case "space":
        case "comment":
          if (it.value)
            seq.items.push({ start: [this.sourceToken] });
          else {
            if (this.atIndentedComment(it.start, seq.indent)) {
              const prev = seq.items[seq.items.length - 2];
              const end = prev?.value?.end;
              if (Array.isArray(end)) {
                arrayPushArray(end, it.start);
                end.push(this.sourceToken);
                seq.items.pop();
                return;
              }
            }
            it.start.push(this.sourceToken);
          }
          return;
        case "anchor":
        case "tag":
          if (it.value || this.indent <= seq.indent)
            break;
          it.start.push(this.sourceToken);
          return;
        case "seq-item-ind":
          if (this.indent !== seq.indent)
            break;
          if (it.value || includesToken(it.start, "seq-item-ind"))
            seq.items.push({ start: [this.sourceToken] });
          else
            it.start.push(this.sourceToken);
          return;
      }
      if (this.indent > seq.indent) {
        const bv = this.startBlockValue(seq);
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
          const start = getFirstKeyStartProps(prev);
          fixFlowSeqItems(fc);
          const sep = fc.end.splice(1, fc.end.length);
          sep.push(this.sourceToken);
          const map = {
            type: "block-map",
            offset: fc.offset,
            indent: fc.indent,
            items: [{ start, key: fc, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else {
          yield* this.lineEnd(fc);
        }
      }
    }
    flowScalar(type) {
      if (this.onNewLine) {
        let nl = this.source.indexOf(`
`) + 1;
        while (nl !== 0) {
          this.onNewLine(this.offset + nl);
          nl = this.source.indexOf(`
`, nl) + 1;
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
          const start = getFirstKeyStartProps(prev);
          start.push(this.sourceToken);
          return {
            type: "block-map",
            offset: this.offset,
            indent: this.indent,
            items: [{ start, explicitKey: true }]
          };
        }
        case "map-value-ind": {
          this.onKeyLine = true;
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          return {
            type: "block-map",
            offset: this.offset,
            indent: this.indent,
            items: [{ start, key: null, sep: [this.sourceToken] }]
          };
        }
      }
      return null;
    }
    atIndentedComment(start, indent) {
      if (this.type !== "comment")
        return false;
      if (this.indent <= indent)
        return false;
      return start.every((st) => st.type === "newline" || st.type === "space");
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
  }
  exports.Parser = Parser;
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS(function(exports) {
  var composer = require_composer();
  var Document = require_Document();
  var errors = require_errors();
  var log = require_log();
  var identity = require_identity();
  var lineCounter = require_line_counter();
  var parser = require_parser();
  function parseOptions(options) {
    const prettyErrors = options.prettyErrors !== false;
    const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter || null;
    return { lineCounter: lineCounter$1, prettyErrors };
  }
  function parseAllDocuments(source, options = {}) {
    const { lineCounter, prettyErrors } = parseOptions(options);
    const parser$1 = new parser.Parser(lineCounter?.addNewLine);
    const composer$1 = new composer.Composer(options);
    const docs = Array.from(composer$1.compose(parser$1.parse(source)));
    if (prettyErrors && lineCounter)
      for (const doc of docs) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter));
      }
    if (docs.length > 0)
      return docs;
    return Object.assign([], { empty: true }, composer$1.streamInfo());
  }
  function parseDocument(source, options = {}) {
    const { lineCounter, prettyErrors } = parseOptions(options);
    const parser$1 = new parser.Parser(lineCounter?.addNewLine);
    const composer$1 = new composer.Composer(options);
    let doc = null;
    for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
      if (!doc)
        doc = _doc;
      else if (doc.options.logLevel !== "silent") {
        doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
        break;
      }
    }
    if (prettyErrors && lineCounter) {
      doc.errors.forEach(errors.prettifyError(source, lineCounter));
      doc.warnings.forEach(errors.prettifyError(source, lineCounter));
    }
    return doc;
  }
  function parse(src, reviver, options) {
    let _reviver = undefined;
    if (typeof reviver === "function") {
      _reviver = reviver;
    } else if (options === undefined && reviver && typeof reviver === "object") {
      options = reviver;
    }
    const doc = parseDocument(src, options);
    if (!doc)
      return null;
    doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
    if (doc.errors.length > 0) {
      if (doc.options.logLevel !== "silent")
        throw doc.errors[0];
      else
        doc.errors = [];
    }
    return doc.toJS(Object.assign({ reviver: _reviver }, options));
  }
  function stringify(value, replacer, options) {
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === undefined && replacer) {
      options = replacer;
    }
    if (typeof options === "string")
      options = options.length;
    if (typeof options === "number") {
      const indent = Math.round(options);
      options = indent < 1 ? undefined : indent > 8 ? { indent: 8 } : { indent };
    }
    if (value === undefined) {
      const { keepUndefined } = options ?? replacer ?? {};
      if (!keepUndefined)
        return;
    }
    if (identity.isDocument(value) && !_replacer)
      return value.toString(options);
    return new Document.Document(value, _replacer, options).toString(options);
  }
  exports.parse = parse;
  exports.parseAllDocuments = parseAllDocuments;
  exports.parseDocument = parseDocument;
  exports.stringify = stringify;
});

// src/cli/main.ts
import { appendFileSync as appendFileSync2, existsSync as existsSync16, mkdirSync as mkdirSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { dirname as dirname2, resolve as resolve18 } from "node:path";

// src/core/canonical.ts
var textEncoder = new TextEncoder;
var textDecoder = new TextDecoder("utf-8", { fatal: true });
function utf8Encode(text) {
  const encoded = textEncoder.encode(text);
  const copy = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  copy.set(encoded);
  return copy;
}
function utf8Decode(bytes) {
  try {
    return textDecoder.decode(bytes);
  } catch {
    return null;
  }
}
function hexEncode(bytes) {
  let out = "";
  for (let i = 0;i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}
function base64UrlEncode(bytes) {
  let bin = "";
  for (let i = 0;i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
var BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
function base64UrlDecode(input) {
  if (input.length === 0 || !BASE64URL_RE.test(input))
    return null;
  const padLen = (4 - input.length % 4) % 4;
  if (padLen === 3)
    return null;
  const b64 = `${input.replaceAll("-", "+").replaceAll("_", "/")}${"=".repeat(padLen)}`;
  try {
    const bin = atob(b64);
    const out = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0;i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}
function canonicalJson(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => item === undefined ? "null" : canonicalJson(item));
    return `[${items.join(",")}]`;
  }
  const record = value;
  const entries = Object.keys(record).filter((key) => record[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${entries.join(",")}}`;
}
async function sha256(data) {
  const bytes = typeof data === "string" ? utf8Encode(data) : new Uint8Array(data);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return new Uint8Array(digest);
}
async function sha256Hex(data) {
  return hexEncode(await sha256(data));
}
async function sha256Base64Url(data) {
  return base64UrlEncode(await sha256(data));
}

// src/core/redact.ts
var REDACTION_CLASSES = [
  "gcp-private-key",
  "pem",
  "jwt",
  "sib-token",
  "sibdc-code",
  "mandate-token",
  "aws-key",
  "github-token",
  "slack-token",
  "google-api-key",
  "sk-key",
  "auth-header",
  "conn-string",
  "url-secret",
  "assignment"
];
var MARKER = "«redacted:[a-z-]{1,40}»";
var EXACT_MARKER_RE = new RegExp(`^${MARKER}$`);
function emptyCounts() {
  const counts = {};
  for (const c of REDACTION_CLASSES)
    counts[c] = 0;
  return counts;
}
function marker(cls) {
  return `«redacted:${cls}»`;
}
var GCP_PRIVATE_KEY_RE = new RegExp(`("private_key"\\s*:\\s*")(?!${MARKER}")((?:[^"\\\\]|\\\\.){1,16384})(")`, "g");
var PEM_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]{1,16384}?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;
var JWT_RE = /eyJ[A-Za-z0-9_-]{10,500}\.[A-Za-z0-9_-]{10,500}\.[A-Za-z0-9_-]{10,500}/g;
var SIB_TOKEN_RE = /sib_[0-9A-Za-z]{26}_[A-Za-z0-9_-]{43}/g;
var SIBDC_CODE_RE = /sibdc_[A-Za-z]{8}_[A-Za-z0-9_-]{43}/g;
var MANDATE_TOKEN_RE = /\b(?:mnd|mct)_[0-9A-Za-z]{16,40}_[A-Za-z0-9_-]{20,128}/g;
var AWS_KEY_ID_RE = /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g;
var AWS_SECRET_RE = /aws_secret_access_key\s*[:=]\s*['"]?[A-Za-z0-9/+=]{20,80}['"]?/gi;
var GITHUB_TOKEN_RE = /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{22,255})\b/g;
var SLACK_TOKEN_RE = /\bxox[baprs]-[A-Za-z0-9-]{10,128}\b/g;
var GOOGLE_API_KEY_RE = /\bAIza[0-9A-Za-z_-]{35}\b/g;
var SK_KEY_RE = /\bsk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{20,120}\b/g;
var AUTH_SCHEME = "[A-Za-z][A-Za-z0-9._-]{0,40}";
var AUTH_DECLINED = `(?:Bearer|Basic|Token|Digest|Negotiate|NTLM|OAuth|DPoP)\\s+${MARKER}(?=[\\s"']|$)`;
var AUTH_HEADER_RE = new RegExp(`Authorization:\\s*(?!${AUTH_DECLINED})(${AUTH_SCHEME})\\s+([^\\s\\r\\n"']{1,2048})`, "gi");
var CONN_STRING_RE = /[a-zA-Z][a-zA-Z0-9+.-]{0,30}:\/\/[^\s:@/"']{1,255}:[^\s@/"']{1,255}@[^\s/"']{1,255}/g;
var URL_SECRET_PARAM = "(?:access_token|refresh_token|id_token|token|api_key|apikey|secret|client_secret|sig|signature|x-amz-signature|x-amz-security-token|x-goog-signature|auth|key)";
var URL_SECRET_RE = new RegExp(`([?&])(${URL_SECRET_PARAM})=(?!${MARKER}(?:[&#\\s"']|$))([^&#\\s"']{4,2048})`, "gi");
var GOVERNED_NAME = "[A-Za-z0-9_-]{0,60}(?:SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE[_-]KEY|API[_-]KEY|CREDENTIAL|ACCESS[_-]KEY|CLIENT[_-]SECRET|MNEMONIC|SEED|SESSION|COOKIE|AUTH)[A-Za-z0-9_-]{0,60}";
var QUOTED_VAL = `"(?:[^"\\\\\\r\\n]|\\\\.){0,20000}"|'(?:[^'\\\\\\r\\n]|\\\\.){0,20000}'`;
var EXACT_MARKER_GUARD = `(?!(?:${MARKER}|"${MARKER}"|'${MARKER}')(?![^\\s,}\\]&#]))`;
var ASSIGNMENT_RE = new RegExp(`(?:(?<q>["'])(?<qname>${GOVERNED_NAME})\\k<q>|\\b(?<uname>${GOVERNED_NAME})\\b)` + `(?<sep>\\s*[:=]\\s*)${EXACT_MARKER_GUARD}` + `(?<value>${QUOTED_VAL}|[^\\s,}\\]]{4,20000})`, "gi");
var AUTH_DECLINED_RE = new RegExp(`^authorization:\\s*${AUTH_DECLINED}`, "i");
var CREDENTIAL_NAME_RE = /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE[_-]KEY|API[_-]KEY|CREDENTIAL|ACCESS[_-]KEY|MNEMONIC/i;
var SENSITIVE_OBJECT_KEY_RE = /^(?:[A-Za-z0-9_-]*?(?:secret|token|password|passwd|private[_-]?key|api[_-]?key|credential|access[_-]?key|client[_-]?secret|authorization|cookie|set-cookie|x-api-key|x-auth-token))$/i;
var WORD_NAME_RE = /^[A-Za-z]*[a-z][A-Za-z]*$/;
var MARKER_GLOBAL_RE = new RegExp(MARKER, "g");
var MARKER_TAIL_RE = new RegExp(`${MARKER}[^\\s,}\\]]`);
function isSecretShaped(value) {
  const residue = value.replace(MARKER_GLOBAL_RE, "");
  return residue.length >= 16 || residue.length >= 8 && /[0-9]/.test(residue);
}
function runWholePass(text, cls, re, counts) {
  re.lastIndex = 0;
  return text.replace(re, () => {
    counts[cls]++;
    return marker(cls);
  });
}
function runAssignmentPass(text, counts) {
  ASSIGNMENT_RE.lastIndex = 0;
  return text.replace(ASSIGNMENT_RE, (full, ...rest) => {
    const offset = rest[rest.length - 3];
    const groups = rest[rest.length - 1];
    const name = groups.uname ?? groups.qname ?? "";
    if (groups.uname !== undefined && name.toLowerCase().endsWith("authorization")) {
      const slice = text.slice(offset + name.length - "authorization".length);
      if (AUTH_DECLINED_RE.test(slice))
        return full;
    }
    const isQuoted = groups.value.startsWith('"') || groups.value.startsWith("'");
    const hasMarkerTail = MARKER_TAIL_RE.test(groups.value);
    if (!isQuoted && !hasMarkerTail && WORD_NAME_RE.test(name) && !CREDENTIAL_NAME_RE.test(name) && !isSecretShaped(groups.value)) {
      return full;
    }
    counts.assignment++;
    const keyOut = groups.q !== undefined ? `${groups.q}${name}${groups.q}` : name;
    return `${keyOut}${groups.sep}${marker("assignment")}`;
  });
}
function redact(input) {
  const counts = emptyCounts();
  let text = input;
  GCP_PRIVATE_KEY_RE.lastIndex = 0;
  text = text.replace(GCP_PRIVATE_KEY_RE, (_m, prefix, _val, suffix) => {
    counts["gcp-private-key"]++;
    return `${prefix}${marker("gcp-private-key")}${suffix}`;
  });
  text = runWholePass(text, "pem", PEM_RE, counts);
  text = runWholePass(text, "jwt", JWT_RE, counts);
  text = runWholePass(text, "sib-token", SIB_TOKEN_RE, counts);
  text = runWholePass(text, "sibdc-code", SIBDC_CODE_RE, counts);
  text = runWholePass(text, "mandate-token", MANDATE_TOKEN_RE, counts);
  text = runWholePass(text, "aws-key", AWS_KEY_ID_RE, counts);
  text = runWholePass(text, "aws-key", AWS_SECRET_RE, counts);
  text = runWholePass(text, "github-token", GITHUB_TOKEN_RE, counts);
  text = runWholePass(text, "slack-token", SLACK_TOKEN_RE, counts);
  text = runWholePass(text, "google-api-key", GOOGLE_API_KEY_RE, counts);
  text = runWholePass(text, "sk-key", SK_KEY_RE, counts);
  AUTH_HEADER_RE.lastIndex = 0;
  text = text.replace(AUTH_HEADER_RE, (_m, scheme) => {
    counts["auth-header"]++;
    return `Authorization: ${scheme} ${marker("auth-header")}`;
  });
  text = runWholePass(text, "conn-string", CONN_STRING_RE, counts);
  URL_SECRET_RE.lastIndex = 0;
  text = text.replace(URL_SECRET_RE, (_m, sep, param) => {
    counts["url-secret"]++;
    return `${sep}${param}=${marker("url-secret")}`;
  });
  text = runWholePass(text, "aws-key", AWS_KEY_ID_RE, counts);
  text = runAssignmentPass(text, counts);
  const total = REDACTION_CLASSES.reduce((sum, cls) => sum + counts[cls], 0);
  return { text, counts, total };
}
function redactDeep(value) {
  const counts = emptyCounts();
  function walk(node, parentKey) {
    if (typeof node === "string") {
      if (parentKey !== undefined && SENSITIVE_OBJECT_KEY_RE.test(parentKey) && node.length > 0) {
        if (EXACT_MARKER_RE.test(node))
          return node;
        const inner = redact(node);
        if (inner.total > 0 && EXACT_MARKER_RE.test(inner.text)) {
          for (const c of REDACTION_CLASSES)
            counts[c] += inner.counts[c];
          return inner.text;
        }
        counts.assignment++;
        return marker("assignment");
      }
      const r = redact(node);
      for (const c of REDACTION_CLASSES)
        counts[c] += r.counts[c];
      return r.text;
    }
    if (Array.isArray(node)) {
      return node.map((item) => walk(item));
    }
    if (node !== null && typeof node === "object") {
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        out[k] = walk(v, k);
      }
      return out;
    }
    return node;
  }
  const redacted = walk(value);
  const total = REDACTION_CLASSES.reduce((sum, cls) => sum + counts[cls], 0);
  return { value: redacted, counts, total };
}

// src/core/errors.ts
class GatesError extends Error {
  code;
  exitCode;
  details;
  constructor(code, message, options) {
    super(redact(message).text);
    this.name = "GatesError";
    this.code = code;
    this.exitCode = options?.exitCode ?? (code === "invalid_arguments" ? 2 : 1);
    if (options?.details !== undefined) {
      this.details = options.details;
    }
  }
}
function isGatesError(value) {
  return value instanceof GatesError;
}
function toSafeErrorSummary(error) {
  if (isGatesError(error)) {
    return {
      code: error.code,
      name: error.name,
      message: redact(error.message).text,
      exitCode: error.exitCode
    };
  }
  if (error instanceof Error) {
    return {
      code: "check_failed",
      name: error.name || "Error",
      message: redact(error.message).text,
      exitCode: 1
    };
  }
  return {
    code: "check_failed",
    name: "UnknownError",
    message: "Unexpected non-error failure",
    exitCode: 1
  };
}

// src/core/attestation.ts
var GATE_ATTESTATION_SCHEMA = "gate-attestation@2";
var GATE_ATTESTATION_BUNDLE_SCHEMA = "gate-attestation-bundle@2";
var ATTESTATION_VERDICTS = ["pass", "fail", "waived"];
var SHA256_RE = /^[0-9a-f]{64}$/;
var SUBJECT_SHA_RE = /^[0-9a-f]{7,64}$/;
function isRecord(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function attestationCorePayload(a) {
  return {
    schema: a.schema,
    subject_sha: a.subject_sha,
    check_id: a.check_id,
    pack: a.pack,
    verdict: a.verdict,
    evidence_sha: a.evidence_sha,
    actor: a.actor,
    ...a.mandate_proof !== undefined ? { mandate_proof: a.mandate_proof } : {},
    ...a.policy_sha !== undefined ? { policy_sha: a.policy_sha } : {},
    ...a.rule_ids !== undefined && a.rule_ids.length > 0 ? { rule_ids: [...a.rule_ids].sort() } : {},
    ...a.waiver_reason !== undefined ? { waiver_reason: a.waiver_reason } : {},
    ...a.legacy_receipt !== undefined ? { legacy_receipt: a.legacy_receipt } : {}
  };
}
async function emitAttestation(input) {
  if (!SUBJECT_SHA_RE.test(input.subject_sha)) {
    throw new GatesError("attestation_invalid", "subject_sha must be a 7..64 lowercase hex digest");
  }
  const redactedEvidence = redactDeep(input.evidence).value;
  const redactedActor = redact(input.actor).text.trim() || "unknown";
  const redactedWaiver = input.waiver_reason !== undefined ? redact(input.waiver_reason).text : undefined;
  const redactedMandate = input.mandate_proof !== undefined ? redactDeep(input.mandate_proof).value : undefined;
  const sortedRuleIds = input.rule_ids !== undefined && input.rule_ids.length > 0 ? [...new Set(input.rule_ids)].sort() : undefined;
  const evidenceSha = await sha256Hex(canonicalJson(redactedEvidence));
  const core = attestationCorePayload({
    schema: GATE_ATTESTATION_SCHEMA,
    subject_sha: input.subject_sha,
    check_id: input.check_id,
    pack: input.pack,
    verdict: input.verdict,
    evidence_sha: evidenceSha,
    actor: redactedActor,
    ...redactedMandate !== undefined ? { mandate_proof: redactedMandate } : {},
    ...input.policy_sha !== undefined ? { policy_sha: input.policy_sha } : {},
    ...sortedRuleIds !== undefined ? { rule_ids: sortedRuleIds } : {},
    ...redactedWaiver !== undefined ? { waiver_reason: redactedWaiver } : {},
    ...input.legacy_receipt !== undefined ? { legacy_receipt: input.legacy_receipt } : {}
  });
  const attestationSha = await sha256Hex(canonicalJson(core));
  return {
    schema: GATE_ATTESTATION_SCHEMA,
    subject_sha: input.subject_sha,
    check_id: input.check_id,
    pack: input.pack,
    verdict: input.verdict,
    evidence_sha: evidenceSha,
    attestation_sha: attestationSha,
    actor: redactedActor,
    ...redactedMandate !== undefined ? { mandate_proof: redactedMandate } : {},
    evidence: redactedEvidence,
    ...input.policy_sha !== undefined ? { policy_sha: input.policy_sha } : {},
    ...sortedRuleIds !== undefined ? { rule_ids: sortedRuleIds } : {},
    ...redactedWaiver !== undefined ? { waiver_reason: redactedWaiver } : {},
    ...input.legacy_receipt !== undefined ? { legacy_receipt: input.legacy_receipt } : {}
  };
}
async function buildAttestationBundle(input) {
  const sorted = [...input.attestations].sort((a, b) => a.check_id.localeCompare(b.check_id));
  const verdict = sorted.some((a) => a.verdict === "fail") ? "fail" : "pass";
  const body = {
    schema: GATE_ATTESTATION_BUNDLE_SCHEMA,
    subject_sha: input.subject_sha,
    verdict,
    ...input.policy_sha !== undefined ? { policy_sha: input.policy_sha } : {},
    attestations: sorted
  };
  const bundleSha = await sha256Hex(canonicalJson(body));
  return { ...body, bundle_sha: bundleSha };
}
async function verifyAttestationIntegrity(raw) {
  if (!isRecord(raw) || raw.schema !== GATE_ATTESTATION_SCHEMA) {
    return { ok: false, code: "attestation_invalid", detail: `Expected schema "${GATE_ATTESTATION_SCHEMA}"` };
  }
  if (typeof raw.subject_sha !== "string" || !SUBJECT_SHA_RE.test(raw.subject_sha) || typeof raw.check_id !== "string" || raw.check_id.length === 0 || typeof raw.pack !== "string" || raw.pack.length === 0 || typeof raw.verdict !== "string" || !ATTESTATION_VERDICTS.includes(raw.verdict) || typeof raw.evidence_sha !== "string" || !SHA256_RE.test(raw.evidence_sha) || typeof raw.attestation_sha !== "string" || !SHA256_RE.test(raw.attestation_sha) || typeof raw.actor !== "string" || !isRecord(raw.evidence)) {
    return { ok: false, code: "attestation_invalid", detail: "Missing or malformed gate-attestation@2 fields" };
  }
  const computedEvidenceSha = await sha256Hex(canonicalJson(raw.evidence));
  if (computedEvidenceSha !== raw.evidence_sha) {
    return { ok: false, code: "attestation_tampered", detail: "evidence_sha does not match canonical evidence digest" };
  }
  const typed = raw;
  const computedAttestationSha = await sha256Hex(canonicalJson(attestationCorePayload(typed)));
  if (computedAttestationSha !== raw.attestation_sha) {
    return { ok: false, code: "attestation_tampered", detail: "attestation_sha does not match canonical attestation digest" };
  }
  return { ok: true, attestation_sha: computedAttestationSha, evidence_sha: computedEvidenceSha };
}

// src/core/mandate-crypto.ts
var MAX_JWS_LENGTH = 8192;
var isRecord2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isAllZero = (bytes) => bytes.every((b) => b === 0);
function readDerInteger(der, offset) {
  if (offset + 2 > der.length || der[offset] !== 2)
    return null;
  const len = der[offset + 1];
  if (len === 0 || (len & 128) !== 0)
    return null;
  const start = offset + 2;
  const end = start + len;
  if (end > der.length)
    return null;
  const raw = der.subarray(start, end);
  if ((raw[0] & 128) !== 0)
    return null;
  if (raw.length > 1 && raw[0] === 0 && (raw[1] & 128) === 0)
    return null;
  const trimmed = raw[0] === 0 ? raw.subarray(1) : raw;
  if (trimmed.length === 0 || trimmed.length > 32 || isAllZero(trimmed))
    return null;
  return { value: trimmed, next: end };
}
function parseDerSignature(sig) {
  if (sig.length < 8 || sig[0] !== 48)
    return null;
  const seqLen = sig[1];
  if ((seqLen & 128) !== 0 || 2 + seqLen !== sig.length)
    return null;
  const r = readDerInteger(sig, 2);
  if (r === null)
    return null;
  const s = readDerInteger(sig, r.next);
  if (s === null || s.next !== sig.length)
    return null;
  const out = new Uint8Array(new ArrayBuffer(64));
  out.set(r.value, 32 - r.value.length);
  out.set(s.value, 64 - s.value.length);
  return out;
}
function derToP1363(sig, allowRawP1363 = false) {
  const parsed = parseDerSignature(sig);
  if (parsed !== null || !allowRawP1363 || sig.length !== 64)
    return parsed;
  if (isAllZero(sig.subarray(0, 32)) || isAllZero(sig.subarray(32, 64)))
    return null;
  const copy = new Uint8Array(new ArrayBuffer(64));
  copy.set(sig);
  return copy;
}
function normalizeP256PublicJwk(raw) {
  if (!isRecord2(raw) || raw.kty !== "EC" || raw.crv !== "P-256")
    return null;
  if (raw.d !== undefined)
    return null;
  if (typeof raw.x !== "string" || typeof raw.y !== "string")
    return null;
  const xBytes = base64UrlDecode(raw.x);
  const yBytes = base64UrlDecode(raw.y);
  if (xBytes === null || yBytes === null || xBytes.length !== 32 || yBytes.length !== 32)
    return null;
  return { kty: "EC", crv: "P-256", x: raw.x, y: raw.y };
}
async function importP256VerifyKey(raw) {
  const jwk = normalizeP256PublicJwk(raw);
  if (jwk === null)
    return null;
  try {
    return await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  } catch {
    return null;
  }
}
function parseCompactJws(raw, maxLength = MAX_JWS_LENGTH) {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > maxLength)
    return null;
  const parts = raw.split(".");
  if (parts.length !== 3)
    return null;
  const [headerSegment, payloadSegment, signatureSegment] = parts;
  if (!headerSegment || !payloadSegment || !signatureSegment)
    return null;
  const hBytes = base64UrlDecode(headerSegment);
  const pBytes = base64UrlDecode(payloadSegment);
  const signature = base64UrlDecode(signatureSegment);
  if (hBytes === null || pBytes === null || signature === null)
    return null;
  const hText = utf8Decode(hBytes);
  const pText = utf8Decode(pBytes);
  if (hText === null || pText === null)
    return null;
  let header;
  let payload;
  try {
    header = JSON.parse(hText);
    payload = JSON.parse(pText);
  } catch {
    return null;
  }
  if (!isRecord2(header) || !isRecord2(payload) || typeof header.alg !== "string")
    return null;
  if (header.crit !== undefined)
    return null;
  if (header.typ !== undefined && typeof header.typ !== "string")
    return null;
  if (header.kid !== undefined && typeof header.kid !== "string")
    return null;
  return {
    headerSegment,
    payloadSegment,
    header,
    payload,
    signature
  };
}
async function verifyCompactEs256Jws(rawJws, publicKeyJwk, expectedTyp) {
  const parsed = parseCompactJws(rawJws);
  if (parsed === null)
    return { ok: false, code: "bad_jws", detail: "Malformed compact JWS" };
  if (parsed.header.alg !== "ES256")
    return { ok: false, code: "unsupported_alg", detail: "Expected alg=ES256" };
  if (expectedTyp !== undefined && parsed.header.typ !== expectedTyp) {
    return { ok: false, code: "unsupported_alg", detail: `Expected typ=${expectedTyp}` };
  }
  if (parsed.signature.length !== 64)
    return { ok: false, code: "invalid_signature", detail: "ES256 signature must be 64 bytes" };
  const key = await importP256VerifyKey(publicKeyJwk);
  if (key === null)
    return { ok: false, code: "invalid_public_key", detail: "Invalid P-256 public key" };
  try {
    const valid = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, parsed.signature, utf8Encode(`${parsed.headerSegment}.${parsed.payloadSegment}`));
    if (!valid)
      return { ok: false, code: "invalid_signature", detail: "ES256 JWS signature verification failed" };
  } catch {
    return { ok: false, code: "invalid_signature", detail: "ES256 verification error" };
  }
  return { ok: true, header: parsed.header, payload: parsed.payload };
}
async function verifyWebAuthnAssertion(assertion, publicKeyJwk, options) {
  if (assertion.clientDataJSON.length === 0 || assertion.clientDataJSON.length > MAX_JWS_LENGTH || assertion.authenticatorData.length === 0 || assertion.authenticatorData.length > MAX_JWS_LENGTH || assertion.signature.length === 0 || assertion.signature.length > MAX_JWS_LENGTH) {
    return { ok: false, code: "invalid_structure", detail: "WebAuthn assertion field empty or exceeds 8192 bytes" };
  }
  const cdBytes = base64UrlDecode(assertion.clientDataJSON);
  if (cdBytes === null)
    return { ok: false, code: "invalid_client_data", detail: "Invalid base64url clientDataJSON" };
  const cdText = utf8Decode(cdBytes);
  if (cdText === null)
    return { ok: false, code: "invalid_client_data", detail: "Invalid UTF-8 clientDataJSON" };
  let cd;
  try {
    cd = JSON.parse(cdText);
  } catch {
    return { ok: false, code: "invalid_client_data", detail: "Malformed clientDataJSON" };
  }
  if (!isRecord2(cd) || cd.type !== "webauthn.get") {
    return { ok: false, code: "invalid_client_data_type", detail: "Expected clientData.type=webauthn.get" };
  }
  if (cd.challenge !== options.expectedChallenge) {
    return { ok: false, code: "challenge_mismatch", detail: "WebAuthn challenge does not match root digest" };
  }
  if (typeof cd.origin !== "string" || cd.origin.length === 0) {
    return { ok: false, code: "invalid_client_data", detail: "Missing clientData.origin" };
  }
  if (options.expectedOrigin !== undefined && cd.origin !== options.expectedOrigin) {
    return { ok: false, code: "origin_mismatch", detail: `Origin mismatch (expected ${options.expectedOrigin})` };
  }
  const authData = base64UrlDecode(assertion.authenticatorData);
  if (authData === null || authData.length < 37) {
    return { ok: false, code: "invalid_authenticator_data", detail: "Malformed authenticatorData" };
  }
  const flags = authData[32];
  if ((flags & 1) === 0)
    return { ok: false, code: "user_presence_required", detail: "WebAuthn UP flag unset" };
  if ((flags & 4) === 0)
    return { ok: false, code: "user_verification_required", detail: "WebAuthn UV flag unset" };
  const rp = options.expectedRpId ?? assertion.rpId;
  if (rp !== undefined && hexEncode(authData.subarray(0, 32)) !== hexEncode(await sha256(rp))) {
    return { ok: false, code: "rp_id_mismatch", detail: "rpIdHash mismatch" };
  }
  const key = await importP256VerifyKey(publicKeyJwk);
  if (key === null)
    return { ok: false, code: "invalid_public_key", detail: "Invalid root P-256 public key" };
  const rawSig = base64UrlDecode(assertion.signature);
  const sigP1363 = rawSig === null ? null : derToP1363(rawSig, options.allowRawP1363);
  if (sigP1363 === null)
    return { ok: false, code: "invalid_signature", detail: "Invalid ECDSA signature encoding" };
  const cdHash = await sha256(cdBytes);
  const signed = new Uint8Array(new ArrayBuffer(authData.length + cdHash.length));
  signed.set(authData, 0);
  signed.set(cdHash, authData.length);
  try {
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sigP1363, signed);
    if (!ok)
      return { ok: false, code: "invalid_signature", detail: "WebAuthn ECDSA verification failed" };
  } catch {
    return { ok: false, code: "invalid_signature", detail: "WebAuthn ECDSA verification error" };
  }
  return { ok: true, origin: cd.origin };
}

// src/core/mandate-scope.ts
var TPM_VERSIONS = {
  1: ["gate:skip", "work:admin"],
  2: ["gate:skip", "work:admin", "gate:waive_evidence"],
  3: ["gate:skip", "work:admin", "gate:waive_evidence", "gate:lower_impact"]
};
var DIRECT_ROOT_ONLY_VERBS = new Set([
  "signer:grant",
  "registry:widen",
  "org:configure",
  "secret:read"
]);
var INT_PARAMS = new Set(["max_bytes", "max_amount"]);
var REF_PARAMS = new Set(["work_ref", "ref", "path", "target", "repo", "resource", "cwd"]);
var SET_PARAMS = new Set(["methods", "skill"]);
var SCHEME_PREFIX_RE = /^(?:mandate:|sr:[a-z0-9-]+:mandate:)/;
var NON_NEG_INT_RE = /^(?:0|[1-9][0-9]{0,15})$/;
function parseMandateScope(raw) {
  if (typeof raw !== "string")
    return null;
  const schemeMatch = SCHEME_PREFIX_RE.exec(raw);
  if (schemeMatch === null)
    return null;
  const body = raw.slice(schemeMatch[0].length);
  const qIdx = body.indexOf("?");
  const head = qIdx === -1 ? body : body.slice(0, qIdx);
  const query = qIdx === -1 ? "" : body.slice(qIdx + 1);
  const colon = head.indexOf(":");
  if (colon <= 0 || colon === head.length - 1)
    return null;
  const domain = head.slice(0, colon);
  const actionPart = head.slice(colon + 1);
  const at = actionPart.indexOf("@");
  const action = at === -1 ? actionPart : actionPart.slice(0, at);
  const roleVersion = at === -1 ? null : Number(actionPart.slice(at + 1));
  if (roleVersion !== null && (!Number.isInteger(roleVersion) || roleVersion <= 0))
    return null;
  const params = new Map;
  if (query.length > 0) {
    for (const pair of query.split("&")) {
      const eq = pair.indexOf("=");
      if (eq <= 0)
        return null;
      const k = pair.slice(0, eq);
      const v = pair.slice(eq + 1);
      if (params.has(k) || v.length === 0)
        return null;
      params.set(k, v);
    }
  }
  return { verb: `${domain}:${action}`, roleVersion, params };
}
function refContains(parentRef, childRef) {
  if (parentRef === undefined || childRef === undefined)
    return false;
  return childRef === parentRef || childRef.startsWith(`${parentRef}/`) || childRef.startsWith(`${parentRef}#`);
}
function intervalContains(parent, child) {
  const [ps, pe] = parent.split("/");
  const [cs, ce] = child.split("/");
  if (!ps || !pe || !cs || !ce)
    return false;
  return cs >= ps && ce <= pe;
}
function mandateScopeCovers(parentRaw, childRaw) {
  const parent = parseMandateScope(parentRaw);
  const child = parseMandateScope(childRaw);
  if (parent === null || child === null)
    return false;
  if (parent.verb === "role:tpm" && parent.roleVersion !== null) {
    const allowed = TPM_VERSIONS[parent.roleVersion];
    if (allowed === undefined)
      return false;
    if (!refContains(parent.params.get("work_ref"), child.params.get("work_ref")))
      return false;
    if (child.verb === "role:tpm" && child.roleVersion !== null) {
      return child.roleVersion <= parent.roleVersion;
    }
    return allowed.includes(child.verb);
  }
  if (parent.verb !== child.verb)
    return false;
  for (const [k, pv] of parent.params) {
    const cv = child.params.get(k);
    if (cv === undefined)
      return false;
    if (REF_PARAMS.has(k)) {
      if (!refContains(pv, cv))
        return false;
    } else if (INT_PARAMS.has(k)) {
      if (!NON_NEG_INT_RE.test(pv) || !NON_NEG_INT_RE.test(cv) || Number(cv) > Number(pv))
        return false;
    } else if (k === "window") {
      if (!intervalContains(pv, cv))
        return false;
    } else if (k === "ops") {
      const levels = ["read", "write"];
      if (levels.indexOf(cv) === -1 || levels.indexOf(pv) === -1 || levels.indexOf(cv) > levels.indexOf(pv)) {
        return false;
      }
    } else if (SET_PARAMS.has(k)) {
      const allowed = new Set(pv.split(","));
      if (!cv.split(",").every((x) => allowed.has(x)))
        return false;
    } else if (cv !== pv) {
      return false;
    }
  }
  return true;
}
function findCoveringMandateScope(parentScopes, requiredScope) {
  let best = null;
  for (const scope of parentScopes) {
    if (mandateScopeCovers(scope, requiredScope) && (best === null || scope < best)) {
      best = scope;
    }
  }
  return best;
}

// src/core/mandate-claims.ts
var keySet = (...keys) => new Set(keys);
var PROOF_KEYS = keySet("version", "root", "links");
var ROOT_KEYS = keySet("request", "public_key_jwk", "webauthn");
var ASSERTION_KEYS = keySet("rpId", "credentialId", "authenticatorData", "clientDataJSON", "signature");
var TERM_KEYS = ["iat", "exp", "max_depth", "max_uses", "scopes", "principal", "cnf"];
var REQUEST_KEYS = keySet("request_id", ...TERM_KEYS);
var LINK_KEYS = keySet("parent_digest", ...TERM_KEYS);
var LINK_HEADER_KEYS = keySet("alg", "typ", "kid");
var MEMBER_KEYS = keySet("_tag", "member_id");
var SESSION_KEYS = keySet("_tag", "session_id");
var CNF_KEYS = keySet("jwk");
var PUBLIC_JWK_KEYS = keySet("kty", "crv", "x", "y", "kid", "alg", "use");
var isRecord3 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var hasOnlyKeys = (value, allowed) => Object.keys(value).every((key) => allowed.has(key));
var isNonNegInt = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER;
var isOptionalString = (v) => v === undefined || typeof v === "string";
function isClosedPublicJwk(jwk) {
  const { kid, alg, use } = jwk;
  if (!hasOnlyKeys(jwk, PUBLIC_JWK_KEYS) || alg !== undefined && alg !== "ES256" || use !== undefined && use !== "sig")
    return false;
  return kid === undefined || typeof kid === "string" && kid.length > 0 && kid.length <= 128;
}
function readProofParts(proof) {
  const { root, links } = proof;
  if (!hasOnlyKeys(proof, PROOF_KEYS) || !isRecord3(root) || !hasOnlyKeys(root, ROOT_KEYS) || !Array.isArray(links))
    return null;
  const { request, webauthn, public_key_jwk: publicKeyJwk } = root;
  if (!isRecord3(request) || !isRecord3(webauthn))
    return null;
  if (isRecord3(publicKeyJwk) && normalizeP256PublicJwk(publicKeyJwk) !== null && !isClosedPublicJwk(publicKeyJwk))
    return null;
  return { request, webauthn, publicKeyJwk, links };
}
function readRootAssertion(raw) {
  const { authenticatorData, clientDataJSON, signature, rpId } = raw;
  if (!hasOnlyKeys(raw, ASSERTION_KEYS) || !isOptionalString(raw.credentialId) || !isOptionalString(rpId))
    return null;
  if (typeof authenticatorData !== "string" || typeof clientDataJSON !== "string" || typeof signature !== "string")
    return null;
  return { authenticatorData, clientDataJSON, signature, ...rpId !== undefined ? { rpId } : {} };
}
var isMember = (v) => isRecord3(v) && hasOnlyKeys(v, MEMBER_KEYS) && v._tag === "member" && typeof v.member_id === "string";
var isSession = (v) => isRecord3(v) && hasOnlyKeys(v, SESSION_KEYS) && v._tag === "session" && typeof v.session_id === "string";
function readHolderKey(cnf) {
  if (!isRecord3(cnf) || !hasOnlyKeys(cnf, CNF_KEYS) || !isRecord3(cnf.jwk) || !isClosedPublicJwk(cnf.jwk))
    return null;
  return normalizeP256PublicJwk(cnf.jwk);
}
function readTerms(raw) {
  const { iat, exp, max_depth, max_uses, scopes } = raw;
  if (!isNonNegInt(iat) || !isNonNegInt(exp) || iat > exp || !isNonNegInt(max_depth) || !isNonNegInt(max_uses) || max_uses === 0)
    return null;
  if (!Array.isArray(scopes) || scopes.length === 0 || scopes.some((s) => parseMandateScope(s) === null))
    return null;
  const holderKey = raw.cnf === undefined ? null : readHolderKey(raw.cnf);
  if (raw.cnf !== undefined && holderKey === null)
    return null;
  return { iat, exp, max_depth, max_uses, scopes, holderKey };
}
function readRootRequest(raw) {
  if (!hasOnlyKeys(raw, REQUEST_KEYS) || typeof raw.request_id !== "string")
    return null;
  return raw.principal === undefined || isMember(raw.principal) ? readTerms(raw) : null;
}
function readLink(header, raw) {
  if (!hasOnlyKeys(header, LINK_HEADER_KEYS) || !hasOnlyKeys(raw, LINK_KEYS) || typeof raw.parent_digest !== "string")
    return null;
  if (raw.principal !== undefined && !isMember(raw.principal) && !isSession(raw.principal))
    return null;
  const terms = readTerms(raw);
  return terms === null ? null : { ...terms, parentDigest: raw.parent_digest };
}

// src/core/mandate-verify.ts
var MANDATE_OFFLINE_PROOF_VERSION = "mandate-proof@1";
var MANDATE_LINK_TYP = "mandate-link+jws";
var MANDATE_USE_TYP = "mandate-use+jws";
var STAMP_KEYS = new Set(["id", "use_id", "root_id", "scope", "chain_digest", "attestation", "_tag", "used_at"]);
var STAMP_CLAIMS = new Set(["use_id", "mandate_id", "root_id", "scope", "chain_digest", "iat", "iss", "org_id"]);
function rootKeyProblem(root, options) {
  const enrolled = options.enrolledRootKeys;
  if (enrolled === undefined) {
    return options.allowUnenrolledRoot === true ? null : "No enrolled root keys are configured: set enrolledRootKeys";
  }
  const match = Array.isArray(enrolled) && enrolled.some((raw) => {
    const key = normalizeP256PublicJwk(raw);
    return key !== null && key.x === root.x && key.y === root.y;
  });
  return match ? null : "The Mandate root was not signed by an enrolled key";
}
async function verifyMandateOfflineProof(proof, options = {}) {
  if (!isRecord3(proof) || proof.version !== MANDATE_OFFLINE_PROOF_VERSION) {
    return { ok: false, code: "invalid_format", detail: `Expected version "${MANDATE_OFFLINE_PROOF_VERSION}"` };
  }
  const parts = readProofParts(proof);
  if (parts === null)
    return { ok: false, code: "invalid_structure", detail: "Malformed or undeclared field on the proof, its root or the root key" };
  const { request, links, publicKeyJwk } = parts;
  const root = readRootRequest(request);
  if (root === null)
    return { ok: false, code: "invalid_structure", detail: "Malformed or undeclared root.request claims" };
  for (const s of root.scopes) {
    const { verb } = parseMandateScope(s);
    if (DIRECT_ROOT_ONLY_VERBS.has(verb) && (root.max_depth !== 0 || links.length !== 0)) {
      return { ok: false, code: "direct_root_only", detail: `Verb ${verb} forbids delegation` };
    }
  }
  const assertion = readRootAssertion(parts.webauthn);
  if (assertion === null)
    return { ok: false, code: "invalid_structure", detail: "Malformed or undeclared root.webauthn fields" };
  const rootDigest = await sha256Base64Url(canonicalJson(request));
  const waRes = await verifyWebAuthnAssertion(assertion, publicKeyJwk, {
    expectedChallenge: rootDigest,
    ...options.expectedRpId !== undefined ? { expectedRpId: options.expectedRpId } : {},
    ...options.expectedOrigin !== undefined ? { expectedOrigin: options.expectedOrigin } : {},
    ...options.allowRawP1363 !== undefined ? { allowRawP1363: options.allowRawP1363 } : {}
  });
  if (!waRes.ok)
    return waRes;
  const rootKey = normalizeP256PublicJwk(publicKeyJwk);
  if (rootKey === null)
    return { ok: false, code: "invalid_public_key", detail: "Invalid root P-256 public key" };
  const unenrolled = rootKeyProblem(rootKey, options);
  if (unenrolled !== null)
    return { ok: false, code: "root_key_not_enrolled", detail: unenrolled };
  if (links.length > root.max_depth) {
    return { ok: false, code: "depth_exceeded", detail: "Delegation chain exceeds root max_depth" };
  }
  const digests = [rootDigest];
  let parent = root;
  let parentDigest = rootDigest;
  for (let i = 0;i < links.length; i++) {
    if (parent.max_depth === 0)
      return { ok: false, code: "depth_exceeded", detail: "Parent max_depth is 0" };
    if (parent.holderKey === null)
      return { ok: false, code: "missing_cnf_jwk", detail: "Missing parent cnf.jwk" };
    const jws = await verifyCompactEs256Jws(links[i], parent.holderKey, MANDATE_LINK_TYP);
    if (!jws.ok)
      return jws;
    const link = readLink(jws.header, jws.payload);
    if (link === null)
      return { ok: false, code: "invalid_structure", detail: `Malformed or undeclared link[${i}] claims` };
    if (link.parentDigest !== parentDigest) {
      return { ok: false, code: "chain_link_broken", detail: `link[${i}].parent_digest mismatch` };
    }
    if (link.max_depth >= parent.max_depth || link.exp > parent.exp || link.max_uses > parent.max_uses) {
      return { ok: false, code: "widened", detail: `link[${i}] widened expiry, depth, or uses` };
    }
    if (!link.scopes.every((child) => findCoveringMandateScope(parent.scopes, child) !== null)) {
      return { ok: false, code: "widened", detail: `link[${i}] widened scopes` };
    }
    const linkDigest = await sha256Base64Url(canonicalJson(jws.payload));
    digests.push(linkDigest);
    parentDigest = linkDigest;
    parent = link;
  }
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(now) || now >= root.exp || now >= parent.exp) {
    return { ok: false, code: "expired", detail: `Mandate expired (now=${now})` };
  }
  let coveredBy = null;
  if (options.requiredScope !== undefined) {
    coveredBy = findCoveringMandateScope(parent.scopes, options.requiredScope);
    if (coveredBy === null) {
      return { ok: false, code: "not_covered", detail: "Leaf mandate scopes do not cover required scope" };
    }
  }
  const chainDigest = await sha256Base64Url(canonicalJson(digests));
  return {
    ok: true,
    rootDigest,
    chainDigest,
    depth: links.length,
    scopes: parent.scopes,
    coveredBy,
    rootKey,
    rootIat: root.iat,
    rootExp: root.exp,
    holderKey: parent.holderKey
  };
}
async function verifyMandateStamp(stamp, jwks, options = {}) {
  if (jwks === undefined || jwks === null || !isRecord3(jwks) || !Array.isArray(jwks.keys)) {
    return { verified: false, reason: "jwks_unavailable" };
  }
  if (!isRecord3(stamp) || !hasOnlyKeys(stamp, STAMP_KEYS) || typeof stamp.id !== "string" || typeof stamp.use_id !== "string" || typeof stamp.root_id !== "string" || typeof stamp.scope !== "string" || typeof stamp.chain_digest !== "string" || typeof stamp.attestation !== "string") {
    return { verified: false, reason: "malformed" };
  }
  const parsed = parseCompactJws(stamp.attestation, 4096);
  if (parsed === null || parsed.header.alg !== "ES256" || parsed.header.typ !== MANDATE_USE_TYP || !parsed.header.kid) {
    return { verified: false, reason: "malformed" };
  }
  if (parsed.signature.length !== 64)
    return { verified: false, reason: "bad_signature" };
  const entry = jwks.keys.find((k) => isRecord3(k) && k.kid === parsed.header.kid);
  const jwk = entry !== undefined ? normalizeP256PublicJwk(entry) : null;
  const key = jwk !== null ? await importP256VerifyKey(jwk) : null;
  if (key === null)
    return { verified: false, reason: "unknown_key" };
  const jwsRes = await verifyCompactEs256Jws(stamp.attestation, jwk);
  if (!jwsRes.ok)
    return { verified: false, reason: "bad_signature" };
  const p = jwsRes.payload;
  if (!hasOnlyKeys(p, STAMP_CLAIMS))
    return { verified: false, reason: "malformed" };
  if (p.use_id !== stamp.use_id || p.mandate_id !== stamp.id || p.root_id !== stamp.root_id || p.scope !== stamp.scope || p.chain_digest !== stamp.chain_digest) {
    return { verified: false, reason: "stamp_mismatch" };
  }
  if (options.expectedOrgId !== undefined && p.org_id !== options.expectedOrgId) {
    return { verified: false, reason: "stamp_mismatch" };
  }
  if (options.expectedIssuer !== undefined && p.iss !== options.expectedIssuer) {
    return { verified: false, reason: "stamp_mismatch" };
  }
  if (options.requiredScope !== undefined && !mandateScopeCovers(stamp.scope, options.requiredScope)) {
    return { verified: false, reason: "not_covered" };
  }
  return {
    verified: true,
    kid: parsed.header.kid,
    chain_digest: stamp.chain_digest,
    scope: stamp.scope,
    ...typeof p.iss === "string" ? { iss: p.iss } : {}
  };
}

// src/core/attestation-credential.ts
var OIDC_CREDENTIAL_KIND = "oidc-token@1";
var MANDATE_PROOF_MAX_CHARS = 16384;
var isRecord4 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function credentialProblem(raw) {
  if (!isRecord4(raw))
    return "signature.credential must be an object";
  const keys = Object.keys(raw).sort().join();
  if (raw.kind === OIDC_CREDENTIAL_KIND) {
    if (keys !== "jwk,kind,token")
      return "an OIDC credential holds exactly kind, token and jwk";
    if (typeof raw.token !== "string" || raw.token.length === 0 || raw.token.length > MAX_JWS_LENGTH) {
      return `the OIDC token must be 1 to ${MAX_JWS_LENGTH} characters`;
    }
    return normalizeP256PublicJwk(raw.jwk) === null ? "the credential's jwk must be a P-256 public key" : null;
  }
  if (raw.kind === MANDATE_OFFLINE_PROOF_VERSION) {
    if (keys !== "kind,proof" || !isRecord4(raw.proof))
      return "a Mandate credential holds exactly kind and proof";
    return canonicalJson(raw.proof).length > MANDATE_PROOF_MAX_CHARS ? `the Mandate proof exceeds ${MANDATE_PROOF_MAX_CHARS} characters` : null;
  }
  return "signature.credential.kind is unknown";
}
function jwkThumbprint(jwk) {
  return sha256Base64Url(canonicalJson({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }));
}
async function jwkThumbprintUri(jwk) {
  return `urn:ietf:params:oauth:jwk-thumbprint:sha-256:${await jwkThumbprint(jwk)}`;
}

// src/core/attestation-inputs.ts
var GATE_INPUTS_SCHEMA = "gate-inputs@1";
var GATE_ENV_SCHEMA = "gate-env@1";
var INPUT_FILES_MAX = 1e5;
var MODE_RE = /^(?:100644|100755|120000)$/;
var BLOB_SHA_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
var OS_ARCH_RE = /^(?:linux|darwin|windows)-(?:x64|arm64)$/;
var VERSION_RE = /^[0-9]+(?:\.[0-9A-Za-z+-]+)+$/;
function compareCodeUnits(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function isRepoRelative(path) {
  if (path.length === 0 || path.includes("\\") || path.includes("\x00"))
    return false;
  return path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}
async function computeInputsSha(input) {
  if (input.files.length === 0) {
    throw new GatesError("attestation_invalid", "A check with no input files cannot be content-addressed");
  }
  if (input.files.length > INPUT_FILES_MAX) {
    throw new GatesError("attestation_invalid", `A check may declare at most ${INPUT_FILES_MAX} input files`);
  }
  const sorted = [...input.files].sort((a, b) => compareCodeUnits(a.path, b.path));
  sorted.forEach((file, i) => {
    if (!isRepoRelative(file.path)) {
      throw new GatesError("attestation_invalid", `Input path must be repository-relative: ${JSON.stringify(file.path)}`);
    }
    if (!MODE_RE.test(file.mode)) {
      throw new GatesError("attestation_invalid", `Input ${file.path} must be a regular file or a symbolic link`);
    }
    if (!BLOB_SHA_RE.test(file.blob_sha)) {
      throw new GatesError("attestation_invalid", `Input ${file.path} has a malformed git blob id`);
    }
    if (i > 0 && sorted[i - 1].path === file.path) {
      throw new GatesError("attestation_invalid", `Input ${file.path} is listed twice`);
    }
  });
  return sha256Hex(canonicalJson({
    schema: GATE_INPUTS_SCHEMA,
    check: input.check,
    files: sorted.map((file) => [file.path, file.mode, file.blob_sha])
  }));
}
async function computeEnvDigest(profile) {
  if (!OS_ARCH_RE.test(profile.os_arch)) {
    throw new GatesError("attestation_invalid", `os_arch must look like "linux-x64", got ${JSON.stringify(profile.os_arch)}`);
  }
  for (const [name, version] of Object.entries(profile.runtimes)) {
    if (!VERSION_RE.test(version)) {
      throw new GatesError("attestation_invalid", `Runtime ${name} needs an exact version, got ${JSON.stringify(version)}`);
    }
  }
  return sha256Hex(canonicalJson({
    schema: GATE_ENV_SCHEMA,
    os_arch: profile.os_arch,
    runtimes: profile.runtimes,
    env: profile.env
  }));
}

// node_modules/yaml/dist/index.js
var composer = require_composer();
var Document = require_Document();
var Schema = require_Schema();
var errors = require_errors();
var Alias = require_Alias();
var identity = require_identity();
var Pair = require_Pair();
var Scalar = require_Scalar();
var YAMLMap = require_YAMLMap();
var YAMLSeq = require_YAMLSeq();
var cst = require_cst();
var lexer = require_lexer();
var lineCounter = require_line_counter();
var parser = require_parser();
var publicApi = require_public_api();
var visit = require_visit();
var $Composer = composer.Composer;
var $Document = Document.Document;
var $Schema = Schema.Schema;
var $YAMLError = errors.YAMLError;
var $YAMLParseError = errors.YAMLParseError;
var $YAMLWarning = errors.YAMLWarning;
var $Alias = Alias.Alias;
var $isAlias = identity.isAlias;
var $isCollection = identity.isCollection;
var $isDocument = identity.isDocument;
var $isMap = identity.isMap;
var $isNode = identity.isNode;
var $isPair = identity.isPair;
var $isScalar = identity.isScalar;
var $isSeq = identity.isSeq;
var $Pair = Pair.Pair;
var $Scalar = Scalar.Scalar;
var $YAMLMap = YAMLMap.YAMLMap;
var $YAMLSeq = YAMLSeq.YAMLSeq;
var $Lexer = lexer.Lexer;
var $LineCounter = lineCounter.LineCounter;
var $Parser = parser.Parser;
var $parse = publicApi.parse;
var $parseAllDocuments = publicApi.parseAllDocuments;
var $parseDocument = publicApi.parseDocument;
var $stringify = publicApi.stringify;
var $visit = visit.visit;
var $visitAsync = visit.visitAsync;

// src/core/check-inputs.ts
var INPUT_KEYS = new Set(["workspace_package", "paths", "env_profile"]);
var PROFILE_KEYS = new Set(["runtime", "os_arch", "env_allowlist"]);
var LIST_MAX = 256;
var RUNTIME_RE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/;
var ENV_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;
var OS_ARCH_RE2 = /^(?:linux|darwin|windows)-(?:x64|arm64)$/;
var SIGNING_ENV_RE = /^ACTIONS_ID_TOKEN_REQUEST_/i;
var isRecord5 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isInside = (path) => !/[\\\0]/.test(path) && path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
function validateCheckInputs(raw, ctx) {
  const refuse = (detail) => {
    throw new GatesError("pack_invalid", `${ctx}${detail}`);
  };
  const list = (value, key, ok) => {
    if (!Array.isArray(value) || value.length === 0 || value.length > LIST_MAX || !value.every((x) => typeof x === "string" && ok(x))) {
      refuse(`.${key} must be a list of 1 to ${LIST_MAX} valid entries`);
    }
    return value;
  };
  if (!isRecord5(raw))
    return refuse(" must be an object");
  const unknown = Object.keys(raw).find((key) => !INPUT_KEYS.has(key));
  if (unknown !== undefined)
    refuse(` has an unknown key ${JSON.stringify(unknown)}`);
  const { workspace_package, paths, env_profile } = raw;
  if (workspace_package === undefined && paths === undefined)
    refuse(" needs workspace_package or paths");
  if (workspace_package !== undefined && (typeof workspace_package !== "string" || !isInside(workspace_package))) {
    refuse(".workspace_package must be a directory inside the repository");
  }
  if (!isRecord5(env_profile))
    return refuse(".env_profile is required: name the runtimes the check depends on");
  const unknownEnv = Object.keys(env_profile).find((key) => !PROFILE_KEYS.has(key));
  if (unknownEnv !== undefined)
    refuse(`.env_profile has an unknown key ${JSON.stringify(unknownEnv)}`);
  const { os_arch, env_allowlist } = env_profile;
  if (os_arch !== undefined && (typeof os_arch !== "string" || !OS_ARCH_RE2.test(os_arch)))
    refuse('.env_profile.os_arch must look like "linux-x64"');
  return {
    ...workspace_package !== undefined ? { workspace_package } : {},
    ...paths !== undefined ? { paths: list(paths, "paths", (p) => isInside(p.replace(/^!/, ""))) } : {},
    env_profile: {
      runtime: list(env_profile.runtime, "env_profile.runtime", (name) => RUNTIME_RE.test(name)),
      ...os_arch !== undefined ? { os_arch } : {},
      ...env_allowlist !== undefined ? { env_allowlist: list(env_allowlist, "env_profile.env_allowlist", (name) => ENV_NAME_RE.test(name) && !SIGNING_ENV_RE.test(name)) } : {}
    }
  };
}

// src/core/receipt-config.ts
var GATE_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var ISSUE_KEY_RE = /^[A-Z][A-Z0-9]*-[0-9]+$/;
var REF_KEY_RE = /(?:^|\/)([a-z]{2,5}-[0-9]+)(?:-|$)/i;
var TITLE_KEY_RE = /\b([A-Z]{2,5}-[0-9]+)\b/;
var isRecord6 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function optStr(obj, key, ctx, code) {
  const v = obj[key];
  if (v === undefined)
    return;
  if (typeof v !== "string" || v.length === 0)
    throw new GatesError(code, `${ctx}.${key} must be a non-empty string`);
  return v;
}
function optBool(obj, key, ctx, code) {
  const v = obj[key];
  if (v === undefined)
    return;
  if (typeof v !== "boolean")
    throw new GatesError(code, `${ctx}.${key} must be a boolean`);
  return v;
}
function validateReceiptOptions(raw, ctx, code, extraAllowed) {
  if (raw.token !== undefined) {
    throw new GatesError(code, `${ctx}.token is forbidden in YAML; use token_env instead`);
  }
  const allowed = new Set([
    "issue",
    "receipt_path",
    "store_url",
    "token_env",
    "jwks_path",
    "expected_org_id",
    "expected_issuer",
    "allow_skipped",
    "require_human_grant",
    "allow_insecure_http",
    ...extraAllowed
  ]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key))
      throw new GatesError(code, `${ctx} has unknown field "${key}"`);
  }
  const issue = optStr(raw, "issue", ctx, code);
  if (issue !== undefined && !ISSUE_KEY_RE.test(issue)) {
    throw new GatesError(code, `${ctx}.issue must be an issue key (e.g. ABC-123)`);
  }
  const receipt_path = optStr(raw, "receipt_path", ctx, code);
  const store_url = optStr(raw, "store_url", ctx, code);
  if (receipt_path !== undefined && store_url !== undefined) {
    throw new GatesError(code, `${ctx} cannot specify both receipt_path and store_url`);
  }
  const token_env = optStr(raw, "token_env", ctx, code);
  const jwks_path = optStr(raw, "jwks_path", ctx, code);
  const expected_org_id = optStr(raw, "expected_org_id", ctx, code);
  const expected_issuer = optStr(raw, "expected_issuer", ctx, code);
  const allow_skipped = optBool(raw, "allow_skipped", ctx, code);
  const require_human_grant = optBool(raw, "require_human_grant", ctx, code);
  const allow_insecure_http = optBool(raw, "allow_insecure_http", ctx, code);
  return {
    ...issue !== undefined ? { issue } : {},
    ...receipt_path !== undefined ? { receipt_path } : {},
    ...store_url !== undefined ? { store_url } : {},
    ...token_env !== undefined ? { token_env } : {},
    ...jwks_path !== undefined ? { jwks_path } : {},
    ...expected_org_id !== undefined ? { expected_org_id } : {},
    ...expected_issuer !== undefined ? { expected_issuer } : {},
    ...allow_skipped !== undefined ? { allow_skipped } : {},
    ...require_human_grant !== undefined ? { require_human_grant } : {},
    ...allow_insecure_http !== undefined ? { allow_insecure_http } : {}
  };
}
function validatePolicyReceiptsConfig(raw) {
  if (!isRecord6(raw))
    throw new GatesError("policy_invalid", "receipts must be an object");
  if (raw.token !== undefined)
    throw new GatesError("policy_invalid", "receipts.token is forbidden in YAML; use token_env instead");
  const allowed = new Set(["issue", "path", "store_url", "token_env", "jwks_path", "expected_org_id", "expected_issuer", "allow_insecure_http"]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key))
      throw new GatesError("policy_invalid", `receipts has unknown field "${key}"`);
  }
  const issue = optStr(raw, "issue", "receipts", "policy_invalid");
  if (issue !== undefined && !ISSUE_KEY_RE.test(issue))
    throw new GatesError("policy_invalid", "receipts.issue must be an issue key");
  const path = optStr(raw, "path", "receipts", "policy_invalid");
  const store_url = optStr(raw, "store_url", "receipts", "policy_invalid");
  if (path !== undefined && store_url !== undefined)
    throw new GatesError("policy_invalid", "receipts cannot specify both path and store_url");
  const token_env = optStr(raw, "token_env", "receipts", "policy_invalid");
  const jwks_path = optStr(raw, "jwks_path", "receipts", "policy_invalid");
  const expected_org_id = optStr(raw, "expected_org_id", "receipts", "policy_invalid");
  const expected_issuer = optStr(raw, "expected_issuer", "receipts", "policy_invalid");
  const allow_insecure_http = optBool(raw, "allow_insecure_http", "receipts", "policy_invalid");
  return {
    ...issue !== undefined ? { issue } : {},
    ...path !== undefined ? { path } : {},
    ...store_url !== undefined ? { store_url } : {},
    ...token_env !== undefined ? { token_env } : {},
    ...jwks_path !== undefined ? { jwks_path } : {},
    ...expected_org_id !== undefined ? { expected_org_id } : {},
    ...expected_issuer !== undefined ? { expected_issuer } : {},
    ...allow_insecure_http !== undefined ? { allow_insecure_http } : {}
  };
}
function mergeReceiptOptions(a, b) {
  const pickSame = (k) => {
    if (a[k] !== undefined && b[k] !== undefined && a[k] !== b[k]) {
      throw new GatesError("policy_invalid", `Conflicting ${k} across matched rules for receipt:${a.gate}`);
    }
    return a[k] ?? b[k];
  };
  const receipt_path = pickSame("receipt_path");
  const store_url = pickSame("store_url");
  if (receipt_path !== undefined && store_url !== undefined) {
    throw new GatesError("policy_invalid", `Conflicting receipt_path and store_url across matched rules for receipt:${a.gate}`);
  }
  const allow_skipped = a.allow_skipped === false || b.allow_skipped === false ? false : a.allow_skipped ?? b.allow_skipped;
  const require_human_grant = a.require_human_grant === true || b.require_human_grant === true ? true : a.require_human_grant ?? b.require_human_grant;
  const allow_insecure_http = a.allow_insecure_http === false || b.allow_insecure_http === false ? false : a.allow_insecure_http ?? b.allow_insecure_http;
  const issue = pickSame("issue");
  const token_env = pickSame("token_env");
  const jwks_path = pickSame("jwks_path");
  const expected_org_id = pickSame("expected_org_id");
  const expected_issuer = pickSame("expected_issuer");
  return {
    ...a,
    ...issue !== undefined ? { issue } : {},
    ...receipt_path !== undefined ? { receipt_path } : {},
    ...store_url !== undefined ? { store_url } : {},
    ...token_env !== undefined ? { token_env } : {},
    ...jwks_path !== undefined ? { jwks_path } : {},
    ...expected_org_id !== undefined ? { expected_org_id } : {},
    ...expected_issuer !== undefined ? { expected_issuer } : {},
    ...allow_skipped !== undefined ? { allow_skipped } : {},
    ...require_human_grant !== undefined ? { require_human_grant } : {},
    ...allow_insecure_http !== undefined ? { allow_insecure_http } : {}
  };
}
function extractIssueKeyFromText(ref, title) {
  if (ref !== undefined) {
    const m = REF_KEY_RE.exec(ref);
    if (m !== null)
      return { key: m[1].toUpperCase(), from: "ref" };
  }
  if (title !== undefined) {
    const m = TITLE_KEY_RE.exec(title);
    if (m !== null)
      return { key: m[1], from: "title" };
  }
  return { key: null, from: "none" };
}
function isHumanGrant(authorized) {
  return typeof authorized === "string" && authorized.trim().length > 0 && !authorized.startsWith("doctrine:") && !authorized.startsWith("repo:");
}

// src/core/check-pack.ts
var CHECK_PACK_SCHEMA = "check-pack@1";
var PACK_MAX_BYTES = 256 * 1024;
var PACK_REF_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*@[1-9][0-9]*$/;
var CHECK_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+$/;
var isRecord7 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function optString(obj, key, ctx) {
  const v = obj[key];
  if (v === undefined)
    return;
  if (typeof v !== "string" || v.length === 0) {
    throw new GatesError("pack_invalid", `${ctx}.${key} must be a non-empty string`);
  }
  return v;
}
function optStringArray(obj, key, ctx) {
  const v = obj[key];
  if (v === undefined)
    return;
  if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || x.length === 0)) {
    throw new GatesError("pack_invalid", `${ctx}.${key} must be an array of non-empty strings`);
  }
  return v;
}
function optPositiveInt(obj, key, ctx) {
  const v = obj[key];
  if (v === undefined)
    return;
  if (typeof v !== "number" || !Number.isInteger(v) || v <= 0 || v > 600000) {
    throw new GatesError("pack_invalid", `${ctx}.${key} must be an integer between 1 and 600000`);
  }
  return v;
}
function optStringRecord(obj, key, ctx) {
  const v = obj[key];
  if (v === undefined)
    return;
  if (!isRecord7(v))
    throw new GatesError("pack_invalid", `${ctx}.${key} must be a string map`);
  const out = {};
  for (const [k, val] of Object.entries(v)) {
    if (typeof val !== "string")
      throw new GatesError("pack_invalid", `${ctx}.${key}.${k} must be a string`);
    out[k] = val;
  }
  return out;
}
function validateCheck(raw, idx) {
  const ctx = `checks[${idx}]`;
  if (!isRecord7(raw))
    throw new GatesError("pack_invalid", `${ctx} must be an object`);
  const id = optString(raw, "id", ctx);
  if (id === undefined || !CHECK_ID_RE.test(id)) {
    throw new GatesError("pack_invalid", `${ctx}.id must match "<pack>/<check>" kebab-case`);
  }
  const description = optString(raw, "description", ctx);
  const timeout_ms = optPositiveInt(raw, "timeout_ms", ctx);
  const base = {
    id,
    ...description !== undefined ? { description } : {},
    ...timeout_ms !== undefined ? { timeout_ms } : {}
  };
  if (raw.inputs !== undefined && raw.kind !== "shell")
    throw new GatesError("pack_invalid", `${ctx}.inputs is only for shell checks`);
  switch (raw.kind) {
    case "shell": {
      const command = optStringArray(raw, "command", ctx);
      const run = optString(raw, "run", ctx);
      if (command === undefined === (run === undefined)) {
        throw new GatesError("pack_invalid", `${ctx} (shell) must specify exactly one of command or run`);
      }
      const cwd = optString(raw, "cwd", ctx);
      const env_allowlist = optStringArray(raw, "env_allowlist", ctx);
      if (raw.inputs !== undefined && env_allowlist?.some((name) => SIGNING_ENV_RE.test(name)))
        throw new GatesError("pack_invalid", `${ctx}.env_allowlist must not pass the signing token to the check`);
      return {
        ...base,
        kind: "shell",
        ...command !== undefined ? { command } : {},
        ...run !== undefined ? { run } : {},
        ...cwd !== undefined ? { cwd } : {},
        ...env_allowlist !== undefined ? { env_allowlist } : {},
        ...raw.inputs !== undefined ? { inputs: validateCheckInputs(raw.inputs, `${ctx}.inputs`) } : {}
      };
    }
    case "ast-grep": {
      const config = optString(raw, "config", ctx);
      const rule = optString(raw, "rule", ctx);
      const inline_rules = optString(raw, "inline_rules", ctx);
      const modes = [config, rule, inline_rules].filter((x) => x !== undefined).length;
      if (modes !== 1) {
        throw new GatesError("pack_invalid", `${ctx} (ast-grep) must specify exactly one of config, rule, or inline_rules`);
      }
      const paths = optStringArray(raw, "paths", ctx);
      const filter = optString(raw, "filter", ctx);
      return {
        ...base,
        kind: "ast-grep",
        ...config !== undefined ? { config } : {},
        ...rule !== undefined ? { rule } : {},
        ...inline_rules !== undefined ? { inline_rules } : {},
        ...paths !== undefined ? { paths } : {},
        ...filter !== undefined ? { filter } : {}
      };
    }
    case "http-probe": {
      const url = optString(raw, "url", ctx);
      if (url === undefined)
        throw new GatesError("pack_invalid", `${ctx} (http-probe) requires url`);
      const methodRaw = optString(raw, "method", ctx);
      if (methodRaw !== undefined && methodRaw !== "GET" && methodRaw !== "HEAD" && methodRaw !== "POST") {
        throw new GatesError("pack_invalid", `${ctx}.method must be GET, HEAD, or POST`);
      }
      const statusRaw = raw.expect_status;
      let expect_status;
      if (statusRaw !== undefined) {
        if (!Array.isArray(statusRaw) || statusRaw.length === 0 || statusRaw.some((n) => typeof n !== "number" || !Number.isInteger(n) || n < 100 || n > 599)) {
          throw new GatesError("pack_invalid", `${ctx}.expect_status must be a non-empty array of HTTP status codes`);
        }
        expect_status = statusRaw;
      }
      const headers = optStringRecord(raw, "headers", ctx);
      const expect_body_contains = optStringArray(raw, "expect_body_contains", ctx);
      const forbid_body_contains = optStringArray(raw, "forbid_body_contains", ctx);
      const allow_insecure_http = raw.allow_insecure_http === true ? true : raw.allow_insecure_http === undefined || raw.allow_insecure_http === false ? false : (() => {
        throw new GatesError("pack_invalid", `${ctx}.allow_insecure_http must be a boolean`);
      })();
      return {
        ...base,
        kind: "http-probe",
        url,
        ...methodRaw !== undefined ? { method: methodRaw } : {},
        ...headers !== undefined ? { headers } : {},
        ...expect_status !== undefined ? { expect_status } : {},
        ...expect_body_contains !== undefined ? { expect_body_contains } : {},
        ...forbid_body_contains !== undefined ? { forbid_body_contains } : {},
        ...allow_insecure_http ? { allow_insecure_http: true } : {}
      };
    }
    case "mandate-verify": {
      const proof_path = optString(raw, "proof_path", ctx);
      const proof_env = optString(raw, "proof_env", ctx);
      const jwks_path = optString(raw, "jwks_path", ctx);
      const required_scope = optString(raw, "required_scope", ctx);
      const expected_rp_id = optString(raw, "expected_rp_id", ctx);
      const expected_origin = optString(raw, "expected_origin", ctx);
      const expected_org_id = optString(raw, "expected_org_id", ctx);
      const expected_issuer = optString(raw, "expected_issuer", ctx);
      return {
        ...base,
        kind: "mandate-verify",
        ...proof_path !== undefined ? { proof_path } : {},
        ...proof_env !== undefined ? { proof_env } : {},
        ...jwks_path !== undefined ? { jwks_path } : {},
        ...required_scope !== undefined ? { required_scope } : {},
        ...expected_rp_id !== undefined ? { expected_rp_id } : {},
        ...expected_origin !== undefined ? { expected_origin } : {},
        ...expected_org_id !== undefined ? { expected_org_id } : {},
        ...expected_issuer !== undefined ? { expected_issuer } : {}
      };
    }
    case "receipt-verify": {
      const gate = optString(raw, "gate", ctx);
      if (gate === undefined || !GATE_NAME_RE.test(gate)) {
        throw new GatesError("pack_invalid", `${ctx} (receipt-verify) requires a kebab-case gate slug`);
      }
      const opts = validateReceiptOptions(raw, ctx, "pack_invalid", ["id", "kind", "gate", "description", "timeout_ms"]);
      return { ...base, kind: "receipt-verify", gate, ...opts };
    }
    case "builtin": {
      const handler = optString(raw, "handler", ctx);
      if (handler === undefined)
        throw new GatesError("pack_invalid", `${ctx} (builtin) requires handler`);
      const defaults = raw.defaults !== undefined && isRecord7(raw.defaults) ? raw.defaults : undefined;
      return { ...base, kind: "builtin", handler, ...defaults !== undefined ? { defaults } : {} };
    }
    default:
      throw new GatesError("pack_invalid", `${ctx}.kind must be shell, ast-grep, http-probe, mandate-verify, receipt-verify, or builtin`);
  }
}
function validateCheckPack(raw) {
  if (!isRecord7(raw))
    throw new GatesError("pack_invalid", "Check pack root must be an object");
  if (raw.schema !== CHECK_PACK_SCHEMA) {
    throw new GatesError("pack_invalid", `Expected schema "${CHECK_PACK_SCHEMA}"`);
  }
  const pack = optString(raw, "pack", "pack");
  if (pack === undefined || !PACK_REF_RE.test(pack)) {
    throw new GatesError("pack_invalid", "pack name must match <kebab-name>@<major>");
  }
  if (!Array.isArray(raw.checks) || raw.checks.length === 0) {
    throw new GatesError("pack_invalid", "checks must be a non-empty array");
  }
  const seen = new Set;
  const checks = raw.checks.map((item, idx) => {
    const check = validateCheck(item, idx);
    if (seen.has(check.id)) {
      throw new GatesError("pack_invalid", `Duplicate check id "${check.id}" in pack ${pack}`);
    }
    seen.add(check.id);
    return check;
  });
  const description = optString(raw, "description", "pack");
  return { schema: CHECK_PACK_SCHEMA, pack, ...description !== undefined ? { description } : {}, checks };
}
function parseCheckPackYaml(source) {
  if (new TextEncoder().encode(source).byteLength > PACK_MAX_BYTES) {
    throw new GatesError("pack_too_large", `Check pack exceeds ${PACK_MAX_BYTES}-byte maximum`);
  }
  const doc = $parseDocument(source, { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) {
    throw new GatesError("pack_invalid", `YAML parse error: ${doc.errors[0].code}`);
  }
  return validateCheckPack(doc.toJS({ maxAliasCount: 25 }));
}

// src/core/attestation-v3.ts
var GATE_ATTESTATION_V3_SCHEMA = "gate-attestation@3";
var GATE_ATTESTATION_BUNDLE_V3_SCHEMA = "gate-attestation-bundle@3";
var ATTESTATION_JWS_TYP = "gate-attestation+jws";
var ATTESTATION_MAX_CHARS = 1048576;
var RUNNER_CLASSES = ["tier-a:hermetic-sandbox", "tier-b:oidc-runner", "tier-c:local-delegated"];
var SHA256_RE2 = /^[0-9a-f]{64}$/;
var COMMIT_SHA_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
var UTC_SECONDS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
var NAME_MAX = 256;
var REQUIRED_KEYS = [
  "schema",
  "subject_sha",
  "inputs_sha",
  "env_digest",
  "check_id",
  "pack",
  "verdict",
  "evidence_sha",
  "attestation_sha",
  "signed_at",
  "expires_at",
  "actor",
  "evidence",
  "signature"
];
var ALLOWED_KEYS = new Set([...REQUIRED_KEYS, "policy_sha"]);
var SIGNATURE_KEYS = new Set(["alg", "jws", "mandate_proof", "credential"]);
var isRecord8 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var matches = (v, re) => typeof v === "string" && re.test(v);
var isShortText = (v) => typeof v === "string" && v.length > 0 && v.length <= NAME_MAX;
function parseUtcSeconds(value) {
  if (typeof value !== "string" || !UTC_SECONDS_RE.test(value))
    return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && formatUtcSeconds(ms / 1000) === value ? ms / 1000 : null;
}
function formatUtcSeconds(epochSeconds) {
  return new Date(epochSeconds * 1000).toISOString().replace(".000Z", "Z");
}
function corePayload(a) {
  return {
    schema: a.schema,
    subject_sha: a.subject_sha,
    inputs_sha: a.inputs_sha,
    env_digest: a.env_digest,
    check_id: a.check_id,
    pack: a.pack,
    verdict: a.verdict,
    evidence_sha: a.evidence_sha,
    actor: a.actor,
    ...a.policy_sha !== undefined ? { policy_sha: a.policy_sha } : {}
  };
}
function shapeProblem(a) {
  if (a.schema !== GATE_ATTESTATION_V3_SCHEMA)
    return `schema must be "${GATE_ATTESTATION_V3_SCHEMA}"`;
  if (!matches(a.subject_sha, COMMIT_SHA_RE))
    return "subject_sha must be a full commit id";
  for (const key of ["inputs_sha", "env_digest", "evidence_sha", "attestation_sha"]) {
    if (!matches(a[key], SHA256_RE2))
      return `${key} must be a SHA-256 hex digest`;
  }
  if (a.policy_sha !== undefined && !matches(a.policy_sha, SHA256_RE2))
    return "policy_sha must be a SHA-256 hex digest";
  if (!isShortText(a.check_id) || !matches(a.check_id, CHECK_ID_RE))
    return "check_id is malformed";
  if (!isShortText(a.pack) || !matches(a.pack, PACK_REF_RE))
    return "pack is malformed";
  if (!ATTESTATION_VERDICTS.includes(a.verdict))
    return "verdict is unknown";
  if (!isShortText(a.actor))
    return `actor must be 1 to ${NAME_MAX} characters`;
  const signedAt = parseUtcSeconds(a.signed_at);
  const expiresAt = parseUtcSeconds(a.expires_at);
  if (signedAt === null || expiresAt === null)
    return "signed_at and expires_at must be UTC times to the second";
  if (expiresAt <= signedAt)
    return "expires_at must be after signed_at";
  if (!isRecord8(a.evidence) || typeof a.evidence.kind !== "string" || typeof a.evidence.summary !== "string") {
    return "evidence needs a kind and a summary";
  }
  return null;
}
async function emitAttestationV3(input) {
  const evidence = redactDeep(input.evidence).value;
  const body = {
    schema: GATE_ATTESTATION_V3_SCHEMA,
    subject_sha: input.subject_sha,
    inputs_sha: input.inputs_sha,
    env_digest: input.env_digest,
    check_id: input.check_id,
    pack: input.pack,
    verdict: input.verdict,
    evidence_sha: await sha256Hex(canonicalJson(evidence)),
    signed_at: input.signed_at,
    expires_at: input.expires_at,
    actor: redact(input.actor).text.trim() || "unknown",
    evidence,
    ...input.policy_sha !== undefined ? { policy_sha: input.policy_sha } : {}
  };
  const record = { ...body, attestation_sha: await sha256Hex(canonicalJson(corePayload(body))) };
  const problem = shapeProblem(record);
  if (problem !== null)
    throw new GatesError("attestation_invalid", problem);
  return record;
}
function attestationClaims(record, signer) {
  const iat = parseUtcSeconds(record.signed_at);
  const exp = parseUtcSeconds(record.expires_at);
  if (iat === null || exp === null) {
    throw new GatesError("attestation_invalid", "signed_at and expires_at must be UTC times to the second");
  }
  return {
    attestation_sha: record.attestation_sha,
    inputs_sha: record.inputs_sha,
    env_digest: record.env_digest,
    check_id: record.check_id,
    verdict: record.verdict,
    runner_class: signer.runner_class,
    iat,
    exp,
    iss: signer.iss,
    ...signer.org_id !== undefined ? { org_id: signer.org_id } : {},
    ...signer.mandate_chain_digest !== undefined ? { mandate_chain_digest: signer.mandate_chain_digest } : {},
    ...signer.demeter_run_id !== undefined ? { demeter_run_id: signer.demeter_run_id } : {}
  };
}
function claimsMatchAttestation(payload, record) {
  return payload.attestation_sha === record.attestation_sha && payload.inputs_sha === record.inputs_sha && payload.env_digest === record.env_digest && payload.check_id === record.check_id && payload.verdict === record.verdict && payload.iat === parseUtcSeconds(record.signed_at) && payload.exp === parseUtcSeconds(record.expires_at) && payload.mandate_chain_digest === record.signature.mandate_proof?.chain_digest;
}
async function parseAttestationV3(raw) {
  const invalid = (detail) => ({ ok: false, code: "attestation_invalid", detail });
  if (!isRecord8(raw))
    return invalid("Expected an object");
  if (Object.keys(raw).some((key) => !ALLOWED_KEYS.has(key)))
    return invalid("The record has an unknown field");
  const problem = shapeProblem(raw);
  if (problem !== null)
    return invalid(problem);
  const sig = raw.signature;
  if (!isRecord8(sig) || Object.keys(sig).some((key) => !SIGNATURE_KEYS.has(key)))
    return invalid("signature is malformed");
  if (sig.alg !== "ES256" || typeof sig.jws !== "string" || sig.jws.length === 0 || sig.jws.length > MAX_JWS_LENGTH) {
    return invalid(`signature must be an ES256 JWS of at most ${MAX_JWS_LENGTH} characters`);
  }
  if (sig.mandate_proof !== undefined && (!isRecord8(sig.mandate_proof) || typeof sig.mandate_proof.chain_digest !== "string")) {
    return invalid("signature.mandate_proof needs a chain_digest");
  }
  const badCredential = sig.credential === undefined ? null : credentialProblem(sig.credential);
  if (badCredential !== null)
    return invalid(badCredential);
  const attestation = raw;
  if (await sha256Hex(canonicalJson(attestation.evidence)) !== attestation.evidence_sha) {
    return { ok: false, code: "attestation_tampered", detail: "evidence_sha does not match the evidence" };
  }
  if (await sha256Hex(canonicalJson(corePayload(attestation))) !== attestation.attestation_sha) {
    return { ok: false, code: "attestation_tampered", detail: "attestation_sha does not match the record" };
  }
  return { ok: true, attestation };
}
async function buildAttestationBundleV3(attestations) {
  const sorted = [...attestations].sort((a, b) => compareCodeUnits(a.check_id, b.check_id) || compareCodeUnits(a.attestation_sha, b.attestation_sha));
  const body = { schema: GATE_ATTESTATION_BUNDLE_V3_SCHEMA, attestations: sorted };
  return { ...body, bundle_sha: await sha256Hex(canonicalJson(body)) };
}

// src/core/linear-extension.ts
var LINEAR_EXTENSION_VERSION = 1;
var MAX_AREAS = 8;
var MAX_EXPLANATIONS = 8;
var MAX_PLUGINS = 8;
var MAX_AREA_NAME_LEN = 60;
var MAX_EXPLANATION_LEN = 200;
var MAX_AGENT_OR_MODEL_LEN = 200;
var COMMIT_SHA40_RE = /^[0-9a-f]{40}$/;
var ENVELOPE_KEYS = new Set(["version", "visible", "plugins"]);
var ON_BEHALF_OF_KEYS = new Set(["plugin", "agent", "model"]);
var RISK_SCORE_KEYS = new Set(["plugin", "level", "sha", "override", "explanations", "areas"]);
var RISK_AREA_KEYS = new Set(["name", "level", "explanation"]);
var IMPACT_ORDER = { U0: 0, U1: 1, U2: 2, U3: 3 };
function isRecord9(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function invalid(msg) {
  throw new GatesError("linear_extension_invalid", msg);
}
function assertAllowedKeys(obj, allowed, context) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key))
      invalid(`Unknown field "${key}" in ${context}`);
  }
}
function parseRiskLevel(v, field) {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 4)
    invalid(`${field} must be an integer from 1 to 4`);
  return v;
}
function parseTrimmedString(v, field, maxLen, singleLine) {
  if (typeof v !== "string")
    invalid(`${field} must be a string`);
  if (singleLine && /[\r\n]/.test(v))
    invalid(`${field} must be a single line`);
  const trimmed = v.trim();
  if (trimmed.length === 0)
    invalid(`${field} must be non-empty when trimmed`);
  if (trimmed.length > maxLen)
    invalid(`${field} exceeds ${maxLen} characters (${trimmed.length})`);
  return trimmed;
}
function validateRiskArea(raw, index) {
  const ctx = `riskScore.areas[${index}]`;
  if (!isRecord9(raw))
    invalid(`${ctx} must be an object`);
  assertAllowedKeys(raw, RISK_AREA_KEYS, ctx);
  const name = parseTrimmedString(raw.name, `${ctx}.name`, MAX_AREA_NAME_LEN, true);
  const level = parseRiskLevel(raw.level, `${ctx}.level`);
  const explanation = raw.explanation !== undefined ? parseTrimmedString(raw.explanation, `${ctx}.explanation`, MAX_EXPLANATION_LEN, false) : undefined;
  return { name, level, ...explanation !== undefined ? { explanation } : {} };
}
function validatePlugin(raw, index) {
  const ctx = `plugins[${index}]`;
  if (!isRecord9(raw))
    invalid(`${ctx} must be an object`);
  if (raw.plugin === "onBehalfOf") {
    assertAllowedKeys(raw, ON_BEHALF_OF_KEYS, `${ctx} (onBehalfOf)`);
    const agent = parseTrimmedString(raw.agent, `${ctx}.agent`, MAX_AGENT_OR_MODEL_LEN, true);
    const model = raw.model !== undefined ? parseTrimmedString(raw.model, `${ctx}.model`, MAX_AGENT_OR_MODEL_LEN, true) : undefined;
    return { plugin: "onBehalfOf", agent, ...model !== undefined ? { model } : {} };
  }
  if (raw.plugin === "riskScore") {
    assertAllowedKeys(raw, RISK_SCORE_KEYS, `${ctx} (riskScore)`);
    const level = parseRiskLevel(raw.level, `${ctx}.level`);
    if (raw.sha !== undefined && (typeof raw.sha !== "string" || !COMMIT_SHA40_RE.test(raw.sha))) {
      invalid(`${ctx}.sha must be a 40-character lowercase hexadecimal SHA`);
    }
    if (raw.override !== undefined && typeof raw.override !== "boolean")
      invalid(`${ctx}.override must be a boolean`);
    let explanations;
    if (raw.explanations !== undefined) {
      if (!Array.isArray(raw.explanations) || raw.explanations.length > MAX_EXPLANATIONS) {
        invalid(`${ctx}.explanations must be an array of at most ${MAX_EXPLANATIONS} strings`);
      }
      explanations = raw.explanations.map((s, j) => parseTrimmedString(s, `${ctx}.explanations[${j}]`, MAX_EXPLANATION_LEN, false));
    }
    let areas;
    if (raw.areas !== undefined) {
      if (!Array.isArray(raw.areas) || raw.areas.length > MAX_AREAS) {
        invalid(`${ctx}.areas must be an array of at most ${MAX_AREAS} objects`);
      }
      areas = raw.areas.map((area, j) => validateRiskArea(area, j));
    }
    return {
      plugin: "riskScore",
      level,
      ...raw.sha !== undefined ? { sha: raw.sha } : {},
      ...raw.override !== undefined ? { override: raw.override } : {},
      ...explanations !== undefined ? { explanations } : {},
      ...areas !== undefined ? { areas } : {}
    };
  }
  invalid(`Unsupported linear:extension plugin "${String(raw.plugin)}"`);
}
function validateLinearExtension(raw) {
  if (!isRecord9(raw))
    invalid("linear:extension payload must be an object");
  assertAllowedKeys(raw, ENVELOPE_KEYS, "linear:extension");
  if (raw.version !== LINEAR_EXTENSION_VERSION)
    invalid(`linear:extension version must be ${LINEAR_EXTENSION_VERSION}`);
  if (raw.visible !== undefined && typeof raw.visible !== "boolean")
    invalid("linear:extension visible must be a boolean");
  if (!Array.isArray(raw.plugins) || raw.plugins.length === 0 || raw.plugins.length > MAX_PLUGINS) {
    invalid(`linear:extension plugins must contain 1..${MAX_PLUGINS} entries`);
  }
  return {
    version: LINEAR_EXTENSION_VERSION,
    ...raw.visible !== undefined ? { visible: raw.visible } : {},
    plugins: raw.plugins.map((p, i) => validatePlugin(p, i))
  };
}
function formatLinearExtension(input) {
  const validated = validateLinearExtension(input);
  const escapedJson = JSON.stringify(validated).replace(/--(!?)>/g, "--$1\\u003e");
  return `<!-- linear:extension ${escapedJson} -->`;
}
function boundLine(raw, maxLen) {
  const clean = redact(raw).text.replace(/\s+/g, " ").trim() || "No summary provided";
  return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen - 3).trimEnd()}...`;
}
function checkRiskLevel(att) {
  const isMandate = att.evidence.kind === "mandate-verify" || att.check_id.startsWith("mandate/") || att.pack.startsWith("policy-mandate@");
  if (att.verdict === "fail")
    return isMandate || att.legacy_receipt?.user_impact === "U3" ? 4 : 3;
  if (att.verdict === "waived")
    return 2;
  const imp = att.legacy_receipt?.user_impact;
  return att.mandate_proof !== undefined || imp === "U2" || imp === "U3" ? 2 : 1;
}
function attestationsToRiskScore(input, options) {
  const bundle = Array.isArray(input) ? undefined : input;
  const attestations = bundle ? bundle.attestations : input;
  const failed = attestations.filter((a) => a.verdict === "fail");
  const waived = attestations.filter((a) => a.verdict === "waived");
  const passed = attestations.filter((a) => a.verdict === "pass");
  const mandateVerified = attestations.filter((a) => a.mandate_proof !== undefined);
  const verdict = options?.verdict ?? (bundle ? bundle.verdict : failed.length > 0 ? "fail" : "pass");
  let effectiveImpact = options?.userImpact;
  if (effectiveImpact === undefined) {
    for (const att of attestations) {
      const imp = att.legacy_receipt?.user_impact;
      if (imp !== undefined && (effectiveImpact === undefined || IMPACT_ORDER[imp] > IMPACT_ORDER[effectiveImpact]))
        effectiveImpact = imp;
    }
  }
  let sha = options?.sha;
  if (sha === undefined) {
    const firstSha = attestations[0]?.subject_sha;
    if (bundle !== undefined && COMMIT_SHA40_RE.test(bundle.subject_sha))
      sha = bundle.subject_sha;
    else if (firstSha !== undefined && COMMIT_SHA40_RE.test(firstSha) && attestations.every((a) => a.subject_sha === firstSha))
      sha = firstSha;
  }
  let level = 1;
  if (verdict === "fail" || failed.length > 0) {
    level = failed.length >= 2 || failed.some((a) => checkRiskLevel(a) === 4) || effectiveImpact === "U3" ? 4 : 3;
  } else if (effectiveImpact === "U3")
    level = 3;
  else if (effectiveImpact === "U2" || waived.length > 0 || mandateVerified.length > 0)
    level = 2;
  const ranked = attestations.map((att) => ({ att, level: checkRiskLevel(att), order: att.verdict === "fail" ? 0 : att.verdict === "waived" ? 1 : 2 })).sort((a, b) => b.level - a.level || a.order - b.order || a.att.check_id.localeCompare(b.att.check_id));
  const toArea = (entry) => {
    const rawDetail = entry.att.verdict === "waived" && entry.att.waiver_reason !== undefined ? `Waived (${entry.att.waiver_reason}): ${entry.att.evidence.summary}` : entry.att.mandate_proof !== undefined ? `Mandate verified (${entry.att.mandate_proof.scope}): ${entry.att.evidence.summary}` : entry.att.evidence.summary;
    return {
      name: boundLine(entry.att.check_id, MAX_AREA_NAME_LEN),
      level: entry.level,
      explanation: boundLine(rawDetail, MAX_EXPLANATION_LEN)
    };
  };
  let areas;
  if (ranked.length > 0 && ranked.length <= MAX_AREAS) {
    areas = ranked.map(toArea);
  } else if (ranked.length > MAX_AREAS) {
    const head = ranked.slice(0, MAX_AREAS - 1).map(toArea);
    const rest = ranked.slice(MAX_AREAS - 1);
    const maxRest = rest.reduce((acc, r) => r.level > acc ? r.level : acc, 1);
    const counts = [
      rest.some((r) => r.att.verdict === "fail") ? `${rest.filter((r) => r.att.verdict === "fail").length} failed` : "",
      rest.some((r) => r.att.verdict === "waived") ? `${rest.filter((r) => r.att.verdict === "waived").length} waived` : "",
      rest.some((r) => r.att.verdict === "pass") ? `${rest.filter((r) => r.att.verdict === "pass").length} passed` : ""
    ].filter(Boolean);
    areas = [...head, { name: `+${rest.length} additional checks`, level: maxRest, explanation: boundLine(`Remaining checks: ${counts.join(", ")}`, MAX_EXPLANATION_LEN) }];
  }
  const explanations = [];
  if (attestations.length === 0) {
    explanations.push(`Gates ${verdict === "pass" ? "passed" : "failed"} (0 checks evaluated)`);
  } else {
    const parts = [`${passed.length} passed`, ...waived.length > 0 ? [`${waived.length} waived`] : [], ...failed.length > 0 ? [`${failed.length} failed`] : []];
    const suffix = effectiveImpact !== undefined ? ` (impact ${effectiveImpact})` : "";
    explanations.push(boundLine(`Gates ${verdict === "pass" && failed.length === 0 ? "passed" : "failed"}: ${parts.join(", ")}${suffix}`, MAX_EXPLANATION_LEN));
  }
  if (mandateVerified.length > 0)
    explanations.push(boundLine(`Mandate proof verified on ${mandateVerified.length} check(s)`, MAX_EXPLANATION_LEN));
  if (waived.length > 0)
    explanations.push(boundLine(`Waived: ${waived.map((w) => w.check_id).join(", ")}`, MAX_EXPLANATION_LEN));
  for (const item of ranked) {
    if (item.att.verdict !== "fail" || explanations.length >= MAX_EXPLANATIONS)
      break;
    explanations.push(boundLine(`Failed ${item.att.check_id}: ${item.att.evidence.summary}`, MAX_EXPLANATION_LEN));
  }
  const candidate = {
    plugin: "riskScore",
    level,
    ...sha !== undefined ? { sha } : {},
    ...options?.override !== undefined ? { override: options.override } : {},
    explanations,
    ...areas !== undefined ? { areas } : {}
  };
  return validateLinearExtension({ version: LINEAR_EXTENSION_VERSION, plugins: [candidate] }).plugins[0];
}

// src/packs/index.ts
import { existsSync as existsSync8, readFileSync as readFileSync6 } from "node:fs";
import { resolve as resolve7 } from "node:path";

// src/packs/dst-coverage/input.ts
import { existsSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
var OBLIGATION_SCHEMA = "pragma-dst-obligation@1";
var ATTESTATION_SCHEMA = "dst-attestation@1";
var MAX_INPUT_BYTES = 1024 * 1024;
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function readJson(cwd, path) {
  const abs = resolve(cwd, path);
  const rel = relative(cwd, abs);
  if (rel.startsWith("..") || isAbsolute(rel))
    return { ok: false, reason: `${path} is outside the repository` };
  if (!existsSync(abs) || !statSync(abs).isFile())
    return { ok: false, reason: `${path} does not exist` };
  if (statSync(abs).size > MAX_INPUT_BYTES)
    return { ok: false, reason: `${path} exceeds the 1 MiB input bound` };
  try {
    return { ok: true, value: JSON.parse(readFileSync(abs, "utf8")) };
  } catch {
    return { ok: false, reason: `${path} is not valid JSON` };
  }
}
function loadObligations(cwd, path) {
  const json = readJson(cwd, path);
  if (!json.ok)
    return json;
  const list = Array.isArray(json.value) ? json.value : isObj(json.value) ? json.value.obligations : undefined;
  if (!Array.isArray(list))
    return { ok: false, reason: `${path} has no obligations[] array` };
  const out = [];
  for (const [i, raw] of list.entries()) {
    if (!isObj(raw) || raw.schema !== OBLIGATION_SCHEMA || typeof raw.obligationId !== "string" || !/^[0-9a-f]{64}$/.test(raw.obligationId) || typeof raw.minSeedsCi !== "number" || !Number.isInteger(raw.minSeedsCi) || raw.minSeedsCi < 1) {
      return { ok: false, reason: `${path} obligations[${i}] is not a valid ${OBLIGATION_SCHEMA} record` };
    }
    out.push({ obligationId: raw.obligationId, minSeedsCi: raw.minSeedsCi });
  }
  return { ok: true, value: out };
}
function loadAttestation(cwd, path) {
  const json = readJson(cwd, path);
  if (!json.ok)
    return json;
  const doc = isObj(json.value) && isObj(json.value.attestation) ? json.value.attestation : json.value;
  if (!isObj(doc) || doc.schema !== ATTESTATION_SCHEMA) {
    return { ok: false, reason: `${path} is not a ${ATTESTATION_SCHEMA} document` };
  }
  if (typeof doc.commitSha !== "string" || !Array.isArray(doc.results)) {
    return { ok: false, reason: `${path} lacks commitSha or results[]` };
  }
  const results = [];
  for (const [i, r] of doc.results.entries()) {
    if (!isObj(r) || typeof r.obligationId !== "string") {
      return { ok: false, reason: `${path} results[${i}] has no obligationId` };
    }
    results.push({ obligationId: r.obligationId, status: r.status, seedsRun: r.seedsRun });
  }
  return { ok: true, value: { commitSha: doc.commitSha, results } };
}

// src/packs/dst-coverage/coverage.ts
var DEFAULT_OBLIGATIONS_PATH = "dst/obligations.json";
var DEFAULT_ATTESTATION_PATH = "dst/attestation.json";
var str = (v, fallback) => typeof v === "string" && v.length > 0 ? v : fallback;
function fail(summary, diagnostics) {
  return { verdict: "fail", evidence: { kind: "check-output", summary, diagnostics: [...diagnostics] } };
}
function runObligationsCoveredCheck(config, ctx) {
  const obligationsPath = str(config.obligations, DEFAULT_OBLIGATIONS_PATH);
  const attestationPath = str(config.attestation, DEFAULT_ATTESTATION_PATH);
  const expectedSha = str(config.expected_sha, ctx.subjectSha).toLowerCase();
  const obligations = loadObligations(ctx.cwd, obligationsPath);
  if (!obligations.ok) {
    return fail("obligations-covered: cannot verify (fail closed)", [
      { code: "dst-input-unreadable", severity: "error", path: obligationsPath, message: obligations.reason }
    ]);
  }
  const attestation = loadAttestation(ctx.cwd, attestationPath);
  if (!attestation.ok) {
    return fail("obligations-covered: cannot verify (fail closed)", [
      { code: "dst-input-unreadable", severity: "error", path: attestationPath, message: attestation.reason }
    ]);
  }
  const diagnostics = [];
  if (obligations.value.length > 0 && attestation.value.commitSha.toLowerCase() !== expectedSha) {
    diagnostics.push({
      code: "dst-commit-mismatch",
      severity: "error",
      path: attestationPath,
      message: `Attestation is bound to commit ${attestation.value.commitSha}, expected ${expectedSha}: the run is stale`
    });
  }
  for (const o of obligations.value) {
    const results = attestation.value.results.filter((r) => r.obligationId === o.obligationId);
    if (results.length === 0) {
      diagnostics.push({
        code: "dst-obligation-missing",
        severity: "error",
        path: attestationPath,
        message: `No attestation result for obligation ${o.obligationId}`
      });
      continue;
    }
    for (const r of results) {
      if (typeof r.seedsRun !== "number" || !Number.isInteger(r.seedsRun) || r.seedsRun < o.minSeedsCi) {
        diagnostics.push({
          code: "dst-seeds-insufficient",
          severity: "error",
          path: attestationPath,
          message: `Obligation ${o.obligationId} ran ${String(r.seedsRun)} seed(s), minimum ${o.minSeedsCi}`
        });
      }
      if (r.status !== "pass") {
        diagnostics.push({
          code: "dst-status-not-pass",
          severity: "error",
          path: attestationPath,
          message: `Obligation ${o.obligationId} reported status ${JSON.stringify(r.status)}, expected "pass"`
        });
      }
    }
  }
  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed ? `obligations-covered: ${obligations.value.length} obligation(s) covered` : `obligations-covered: ${diagnostics.length} finding(s) across ${obligations.value.length} obligation(s)`,
      details: { obligations: obligations.value.length, findings: diagnostics.length },
      ...passed ? {} : { diagnostics }
    }
  };
}

// src/packs/dst-coverage/index.ts
var DST_COVERAGE_PACK_ID = "dst-coverage@1";
var DST_COVERAGE_PACK = {
  schema: CHECK_PACK_SCHEMA,
  pack: DST_COVERAGE_PACK_ID,
  description: "Fail-closed cross-check of pragma-dst-obligation@1 obligations against a dst-attestation@1 run.",
  checks: [
    {
      id: "dst-coverage/obligations-covered",
      kind: "builtin",
      handler: "dst-coverage/obligations-covered",
      description: "Fail when an obligation has no attestation result, ran fewer than minSeedsCi seeds, is bound to a different commit, or did not pass."
    }
  ]
};
async function runDstCoverageHandler(handler, config, ctx) {
  if (handler === "dst-coverage/obligations-covered")
    return runObligationsCoveredCheck(config, ctx);
  throw new GatesError("unknown_check", `Unknown built-in handler "${handler}"`);
}

// src/packs/launch-readiness/clean-room.ts
import { existsSync as existsSync4, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as join3 } from "node:path";

// src/runner/exec.ts
import { spawnSync } from "node:child_process";
import { existsSync as existsSync2, readdirSync, statSync as statSync2 } from "node:fs";
import { join, relative as relative2 } from "node:path";
var MAX_OUTPUT_BYTES = 256 * 1024;
var DEFAULT_TIMEOUT_MS = 120000;
var ANSI_RE = /[\x1b\x9b][[\]()#;?]*[0-9;]*[A-Za-z@-~]|\x1b\].*?\x07|\x1b[()][A-Za-z0-9]/g;
function stripAnsi(raw) {
  return raw.replace(ANSI_RE, "").replace(/\r\n/g, `
`).split(`
`).map((line) => line.includes("\r") ? line.split("\r").pop() ?? "" : line).join(`
`);
}
function truncateOutput(raw, maxBytes = MAX_OUTPUT_BYTES) {
  const clean = stripAnsi(raw);
  const enc = new TextEncoder;
  const bytes = enc.encode(clean);
  if (bytes.byteLength <= maxBytes)
    return clean;
  const sliced = new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(0, maxBytes));
  return `${sliced}
...[truncated]`;
}
function runCommand(argv, options) {
  const [cmd, ...args] = argv;
  if (cmd === undefined || cmd.length === 0) {
    return { status: 1, stdout: "", stderr: "Empty command argv", timedOut: false, notFound: true };
  }
  const res = spawnSync(cmd, args, {
    cwd: options.cwd,
    env: options.env,
    timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    maxBuffer: options.maxBuffer ?? 8 * 1024 * 1024,
    ...options.input !== undefined ? { input: options.input } : {},
    encoding: "utf8",
    shell: false
  });
  const err = res.error;
  const timedOut = err?.code === "ETIMEDOUT" || res.signal === "SIGTERM";
  const notFound = err?.code === "ENOENT";
  const cap = options.maxOutputBytes ?? MAX_OUTPUT_BYTES;
  const stdout = options.raw === true ? res.stdout ?? "" : truncateOutput(res.stdout ?? "", cap);
  const stderr = truncateOutput(res.stderr ?? (err !== undefined && !notFound && !timedOut ? err.message : ""), cap);
  return {
    status: res.status ?? (timedOut ? 124 : 1),
    stdout,
    stderr,
    timedOut,
    notFound,
    ...err?.code !== undefined ? { errorCode: err.code } : {}
  };
}
function buildCleanEnv(sourceEnv, homeDir, extra) {
  const out = {
    PATH: sourceEnv.PATH ?? "/usr/local/bin:/usr/bin:/bin",
    HOME: homeDir,
    TMPDIR: homeDir,
    LANG: sourceEnv.LANG ?? "C.UTF-8",
    LC_ALL: sourceEnv.LC_ALL ?? "C.UTF-8",
    TERM: "dumb",
    NO_COLOR: "1",
    CI: "true",
    npm_config_update_notifier: "false",
    npm_config_fund: "false",
    npm_config_audit: "false"
  };
  if (sourceEnv.SYSTEMROOT !== undefined)
    out.SYSTEMROOT = sourceEnv.SYSTEMROOT;
  if (extra !== undefined) {
    for (const [k, v] of Object.entries(extra))
      out[k] = v;
  }
  return out;
}
function walkWorkspaceFiles(root, dir = root, acc = []) {
  if (!existsSync2(dir))
    return acc;
  for (const entry of readdirSync(dir)) {
    if (entry === ".git" || entry === "node_modules" || entry === ".scratch" || entry === ".gates-tmp")
      continue;
    const full = join(dir, entry);
    const st = statSync2(full, { throwIfNoEntry: false });
    if (st === undefined)
      continue;
    if (st.isDirectory())
      walkWorkspaceFiles(root, full, acc);
    else if (st.isFile())
      acc.push(relative2(root, full).replaceAll("\\", "/"));
  }
  return acc;
}
function findMergeBase(base, head, label, options) {
  const res = runCommand(["git", "merge-base", "--all", "--end-of-options", base, head], { cwd: options.cwd, env: options.env, timeoutMs: 15000, raw: true });
  const [sha, ...others] = res.status === 0 ? res.stdout.split(`
`).filter(Boolean) : [];
  if (sha === undefined)
    return { ok: false, error: `No merge-base with ${label}; fetch full history (fetch-depth: 0) and pass a base ref that exists` };
  if (others.length > 0)
    return { ok: false, error: `${others.length + 1} merge-bases with ${label}, so the change has no single starting point. Merge ${label} into the change` };
  return { ok: true, sha };
}
async function resolveGitContext(options) {
  const head = runCommand(["git", "rev-parse", "HEAD"], { cwd: options.cwd, env: options.env, timeoutMs: 1e4 });
  const isGitRepo = head.status === 0 && /^[0-9a-f]{40}$/.test(head.stdout.trim());
  let branch;
  let changedFiles;
  let subjectSha;
  let diffError;
  let actor = options.actorOverride ?? options.env.GITHUB_ACTOR ?? "";
  if (isGitRepo) {
    subjectSha = head.stdout.trim();
    const br = runCommand(["git", "rev-parse", "--abbrev-ref", "HEAD"], { cwd: options.cwd, env: options.env, timeoutMs: 1e4 });
    if (br.status === 0 && br.stdout.trim().length > 0 && br.stdout.trim() !== "HEAD") {
      branch = br.stdout.trim();
    } else if (options.env.GITHUB_REF_NAME !== undefined && options.env.GITHUB_REF_NAME.length > 0) {
      branch = options.env.GITHUB_REF_NAME;
    }
    if (actor.length === 0) {
      const email = runCommand(["git", "config", "user.email"], { cwd: options.cwd, env: options.env, timeoutMs: 5000 });
      actor = email.status === 0 && email.stdout.trim().length > 0 ? email.stdout.trim() : "local-runner";
    }
    if (options.explicitFiles !== undefined) {
      changedFiles = [...options.explicitFiles];
    } else if (options.baseRef !== undefined && options.baseRef.length > 0) {
      const target = options.headRef ?? "HEAD";
      const fork = findMergeBase(options.baseRef, target, options.baseRef, options);
      const diff = fork.ok ? runCommand(["git", "diff", "--name-only", "--no-renames", "-z", fork.sha, target, "--"], { cwd: options.cwd, env: options.env, timeoutMs: 15000, raw: true }) : undefined;
      if (!fork.ok)
        diffError = fork.error;
      else if (diff?.status !== 0)
        diffError = "git diff failed";
      changedFiles = diff?.status === 0 ? diff.stdout.split("\x00").filter(Boolean) : [];
    } else {
      const ls = runCommand(["git", "ls-files", "-z"], { cwd: options.cwd, env: options.env, timeoutMs: 15000, raw: true });
      changedFiles = ls.status === 0 ? ls.stdout.split("\x00").filter(Boolean) : [];
    }
  } else {
    changedFiles = options.explicitFiles !== undefined ? [...options.explicitFiles] : walkWorkspaceFiles(options.cwd).sort();
    subjectSha = await sha256Hex(changedFiles.join(`
`));
    if (actor.length === 0)
      actor = "local-runner";
  }
  return {
    isGitRepo,
    subjectSha,
    ...branch !== undefined ? { branch } : {},
    changedFiles: [...new Set(changedFiles)].sort(),
    ...diffError !== undefined ? { diffError } : {},
    actor
  };
}

// src/packs/launch-readiness/package-discovery.ts
import { existsSync as existsSync3, readdirSync as readdirSync2, readFileSync as readFileSync2, statSync as statSync3 } from "node:fs";
import { basename, join as join2, resolve as resolve2 } from "node:path";
var isRecord10 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseBins(raw) {
  const bins = {};
  if (typeof raw.bin === "string" && raw.bin.length > 0 && typeof raw.name === "string") {
    const shortName = raw.name.includes("/") ? raw.name.split("/").pop() : raw.name;
    bins[shortName] = raw.bin;
  } else if (isRecord10(raw.bin)) {
    for (const [k, v] of Object.entries(raw.bin)) {
      if (typeof v === "string" && v.length > 0)
        bins[k] = v;
    }
  }
  return bins;
}
function readPackageAt(dir) {
  const pkgPath = join2(dir, "package.json");
  if (!existsSync3(pkgPath))
    return null;
  let raw;
  try {
    raw = JSON.parse(readFileSync2(pkgPath, "utf8"));
  } catch {
    return null;
  }
  if (!isRecord10(raw) || typeof raw.name !== "string")
    return null;
  const deps = {};
  if (isRecord10(raw.dependencies)) {
    for (const [k, v] of Object.entries(raw.dependencies)) {
      if (typeof v === "string")
        deps[k] = v;
    }
  }
  const engines = {};
  if (isRecord10(raw.engines)) {
    for (const [k, v] of Object.entries(raw.engines)) {
      if (typeof v === "string")
        engines[k] = v;
    }
  }
  return {
    packageDir: dir,
    name: raw.name,
    bins: parseBins(raw),
    dependencies: deps,
    engines
  };
}
function workspaceCandidateDirs(rootDir, workspaces) {
  const patterns = Array.isArray(workspaces) ? workspaces.filter((x) => typeof x === "string") : isRecord10(workspaces) && Array.isArray(workspaces.packages) ? workspaces.packages.filter((x) => typeof x === "string") : [];
  const dirs = [];
  for (const pat of patterns) {
    if (pat.endsWith("/*")) {
      const parent = resolve2(rootDir, pat.slice(0, -2));
      if (!existsSync3(parent))
        continue;
      for (const entry of readdirSync2(parent).sort()) {
        const child = join2(parent, entry);
        if (statSync3(child, { throwIfNoEntry: false })?.isDirectory())
          dirs.push(child);
      }
    } else {
      const target = resolve2(rootDir, pat);
      if (statSync3(target, { throwIfNoEntry: false })?.isDirectory())
        dirs.push(target);
    }
  }
  return dirs;
}
function discoverPackage(cwd, packageDirOverride) {
  if (packageDirOverride !== undefined && packageDirOverride.length > 0) {
    return readPackageAt(resolve2(cwd, packageDirOverride));
  }
  const rootPkgPath = join2(cwd, "package.json");
  if (!existsSync3(rootPkgPath))
    return null;
  let rootRaw;
  try {
    rootRaw = JSON.parse(readFileSync2(rootPkgPath, "utf8"));
  } catch {
    return null;
  }
  const rootPkg = readPackageAt(cwd);
  if (rootPkg !== null && rootRaw.private !== true)
    return rootPkg;
  if (rootPkg !== null && Object.keys(rootPkg.bins).length > 0)
    return rootPkg;
  const candidates = workspaceCandidateDirs(cwd, rootRaw.workspaces).map((d) => ({ dir: d, pkg: readPackageAt(d), raw: existsSync3(join2(d, "package.json")) ? JSON.parse(readFileSync2(join2(d, "package.json"), "utf8")) : null })).filter((c) => c.pkg !== null && c.raw?.private !== true);
  const withBin = candidates.find((c) => Object.keys(c.pkg.bins).length > 0);
  if (withBin !== undefined)
    return withBin.pkg;
  return candidates[0]?.pkg ?? rootPkg;
}
function resolveBinArgv(binAbsPath) {
  if (!existsSync3(binAbsPath))
    return [binAbsPath];
  const firstLine = readFileSync2(binAbsPath, "utf8").split(`
`, 1)[0] ?? "";
  if (firstLine.startsWith("#!") && firstLine.includes("bun"))
    return ["bun", binAbsPath];
  if (firstLine.startsWith("#!") && firstLine.includes("node"))
    return ["node", binAbsPath];
  if (binAbsPath.endsWith(".ts") || binAbsPath.endsWith(".mts"))
    return ["bun", binAbsPath];
  if (binAbsPath.endsWith(".js") || binAbsPath.endsWith(".mjs") || binAbsPath.endsWith(".cjs")) {
    return ["node", binAbsPath];
  }
  return [binAbsPath];
}
function normalizeTarBinPath(binRelPath) {
  const cleaned = binRelPath.replaceAll("\\", "/").replace(/^\.\//, "");
  return `package/${cleaned}`;
}
function binBasename(binRelPath) {
  return basename(binRelPath);
}

// src/packs/launch-readiness/clean-room.ts
function parseTarballName(stdout) {
  const lines = stdout.split(`
`).map((l) => l.trim()).filter((l) => l.endsWith(".tgz"));
  return lines.length > 0 ? lines[lines.length - 1] : null;
}
function runCleanRoomInstallCheck(config, ctx) {
  const pkgDirOverride = typeof config.package_dir === "string" ? config.package_dir : undefined;
  const pkg = discoverPackage(ctx.cwd, pkgDirOverride);
  if (pkg === null) {
    return {
      verdict: "fail",
      evidence: {
        kind: "check-output",
        summary: "No publishable package.json found for clean-room install check",
        diagnostics: [{ code: "clean_room_failed", severity: "error", message: "No package.json discovered" }]
      }
    };
  }
  const sandbox = mkdtempSync(join3(tmpdir(), "gates-clean-room-"));
  const packDir = join3(sandbox, "pack");
  const consumerDir = join3(sandbox, "consumer");
  const homeDir = join3(sandbox, "home");
  mkdirSync(packDir, { recursive: true });
  mkdirSync(consumerDir, { recursive: true });
  mkdirSync(homeDir, { recursive: true });
  const cleanEnv = buildCleanEnv(ctx.env, homeDir);
  const timeoutMs = typeof config.timeout_ms === "number" ? config.timeout_ms : 120000;
  try {
    const pack = runCommand(["npm", "pack", "--ignore-scripts", "--silent", "--pack-destination", packDir], { cwd: pkg.packageDir, env: cleanEnv, timeoutMs });
    const tgzName = parseTarballName(pack.stdout);
    if (pack.status !== 0 || tgzName === null) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: `npm pack failed (exit ${pack.status})`,
          diagnostics: [{ code: "clean_room_failed", severity: "error", message: "npm pack did not produce a .tgz tarball" }],
          ...pack.stderr.length > 0 ? { stderr: pack.stderr } : {}
        }
      };
    }
    const tarballPath = join3(packDir, tgzName);
    if (!existsSync4(tarballPath)) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: "Packed tarball missing on disk",
          diagnostics: [{ code: "clean_room_failed", severity: "error", message: `Expected tarball ${tgzName} not found` }]
        }
      };
    }
    const listing = runCommand(["tar", "-tzf", tarballPath], { cwd: sandbox, env: cleanEnv, timeoutMs: 15000 });
    if (listing.status !== 0) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: "Tarball archive is unreadable or corrupted",
          diagnostics: [{ code: "clean_room_failed", severity: "error", message: "tar -tzf failed on packed archive" }]
        }
      };
    }
    const packedEntries = new Set(listing.stdout.split(`
`).map((l) => l.trim()).filter(Boolean));
    const missingBins = [];
    for (const [binName, relBin] of Object.entries(pkg.bins)) {
      const expectedEntry = normalizeTarBinPath(relBin);
      if (!packedEntries.has(expectedEntry)) {
        missingBins.push({
          code: "clean_room_failed",
          severity: "error",
          message: `Declared bin "${binName}" (${expectedEntry}) is absent from packed tarball`
        });
      }
    }
    if (missingBins.length > 0) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: `Tarball is missing ${missingBins.length} declared bin file(s)`,
          details: { package: pkg.name, packed_files: packedEntries.size },
          diagnostics: missingBins
        }
      };
    }
    writeFileSync(join3(consumerDir, "package.json"), `${JSON.stringify({ name: "gates-clean-room-consumer", private: true, type: "module" })}
`, "utf8");
    const hasDeps = Object.keys(pkg.dependencies).length > 0;
    const installArgs = ["npm", "install", "--ignore-scripts", "--no-audit", "--no-fund"];
    if (!hasDeps || config.offline === true)
      installArgs.push("--offline");
    installArgs.push(tarballPath);
    const inst = runCommand(installArgs, { cwd: consumerDir, env: cleanEnv, timeoutMs });
    if (inst.status !== 0) {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: `Clean-room npm install failed (exit ${inst.status})`,
          diagnostics: [{ code: "clean_room_failed", severity: "error", message: `npm install exited ${inst.status}` }],
          ...inst.stderr.length > 0 ? { stderr: inst.stderr } : {}
        }
      };
    }
    const smokeSpecs = [];
    if (Array.isArray(config.smoke_commands)) {
      for (const entry of config.smoke_commands) {
        if (Array.isArray(entry) && entry.every((x) => typeof x === "string") && entry.length > 0) {
          smokeSpecs.push(entry);
        }
      }
    } else {
      for (const binName of Object.keys(pkg.bins).sort()) {
        smokeSpecs.push([join3(consumerDir, "node_modules/.bin", binName), "--help"]);
      }
    }
    const smokeEnv = {
      ...cleanEnv,
      PATH: `${join3(consumerDir, "node_modules/.bin")}:${cleanEnv.PATH}`
    };
    const diagnostics = [];
    for (const argv of smokeSpecs) {
      const run = runCommand(argv, { cwd: consumerDir, env: smokeEnv, timeoutMs: 30000 });
      if (run.status !== 0) {
        diagnostics.push({
          code: "clean_room_failed",
          severity: "error",
          message: `Clean-room smoke command failed (exit ${run.status}): ${argv[0] ?? ""}`
        });
      }
    }
    const passed = diagnostics.length === 0;
    return {
      verdict: passed ? "pass" : "fail",
      evidence: {
        kind: "check-output",
        summary: passed ? `Clean-room pack, install, and ${smokeSpecs.length} smoke command(s) passed for ${pkg.name}` : `Clean-room smoke verification failed (${diagnostics.length} failure(s))`,
        details: {
          package: pkg.name,
          packed_files: packedEntries.size,
          smoke_commands_run: smokeSpecs.length
        },
        ...diagnostics.length > 0 ? { diagnostics } : {}
      }
    };
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
}

// src/packs/launch-readiness/cli-parity.ts
import { existsSync as existsSync5, readdirSync as readdirSync3, readFileSync as readFileSync3, statSync as statSync4 } from "node:fs";
import { join as join4, relative as relative3, resolve as resolve3 } from "node:path";

// src/packs/launch-readiness/cli-doc-parser.ts
var SHELL_FENCE_RE = /^```(?:bash|sh|shell|zsh|console)\s*$/i;
var RUNNER_PREFIXES = new Set(["npx", "bunx", "pnpx", "env"]);
var ENV_ASSIGN_RE = /^[A-Za-z_][A-Za-z0-9_]*=/;
function splitShellSegments(commandLine) {
  const segments = [];
  let cur = "";
  let quote = null;
  for (let i = 0;i < commandLine.length; i++) {
    const ch = commandLine[i];
    if (quote !== null) {
      if (ch === "\\" && quote === '"' && i + 1 < commandLine.length) {
        cur += ch + commandLine[++i];
        continue;
      }
      if (ch === quote)
        quote = null;
      cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === "#")
      break;
    if (ch === ";" || ch === "|") {
      if (ch === "|" && commandLine[i + 1] === "|")
        i++;
      if (cur.trim().length > 0)
        segments.push(cur.trim());
      cur = "";
      continue;
    }
    if (ch === "&" && commandLine[i + 1] === "&") {
      i++;
      if (cur.trim().length > 0)
        segments.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim().length > 0)
    segments.push(cur.trim());
  return segments;
}
function tokenizeShell(segment) {
  const tokens = [];
  let cur = "";
  let quote = null;
  let hasToken = false;
  let wasQuoted = false;
  for (let i = 0;i < segment.length; i++) {
    const ch = segment[i];
    if (quote !== null) {
      if (ch === "\\" && quote === '"' && i + 1 < segment.length) {
        cur += segment[++i];
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      cur += ch;
      hasToken = true;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      hasToken = true;
      wasQuoted = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push({ value: cur, quoted: wasQuoted });
        cur = "";
        hasToken = false;
        wasQuoted = false;
      }
      continue;
    }
    cur += ch;
    hasToken = true;
  }
  if (hasToken)
    tokens.push({ value: cur, quoted: wasQuoted });
  return tokens;
}
function parseDocCliInvocations(fileRel, content, binNames, binPathBasenames) {
  const results = [];
  const lines = content.replace(/\r\n/g, `
`).split(`
`);
  let inFence = false;
  let acc = "";
  let accLine = 0;
  const flushLine = (rawLine, lineNo) => {
    const stripped = rawLine.trim().replace(/^\$\s+/, "");
    if (stripped.length === 0 || stripped.startsWith("#"))
      return;
    for (const seg of splitShellSegments(stripped)) {
      const toks = tokenizeShell(seg);
      let idx = 0;
      while (idx < toks.length && !toks[idx].quoted && (ENV_ASSIGN_RE.test(toks[idx].value) || RUNNER_PREFIXES.has(toks[idx].value))) {
        const cur = toks[idx].value;
        idx++;
        if (cur === "npx" || cur === "bunx" || cur === "pnpx") {
          while (idx < toks.length && !toks[idx].quoted && toks[idx].value.startsWith("-"))
            idx++;
        }
      }
      if (idx < toks.length && !toks[idx].quoted && (toks[idx].value === "node" || toks[idx].value === "bun")) {
        if (toks[idx + 1]?.value === "run" && !toks[idx + 1].quoted)
          idx += 2;
        else
          idx += 1;
      }
      const head = toks[idx];
      if (head === undefined)
        continue;
      const matchedBin = binNames.has(head.value) ? head.value : binPathBasenames.get(binBasename(head.value));
      if (matchedBin === undefined)
        continue;
      const rest = toks.slice(idx + 1);
      let verb;
      const flags = [];
      for (const tok of rest) {
        if (!tok.quoted && tok.value === "--")
          break;
        if (!tok.quoted && tok.value.startsWith("--") && tok.value.length > 2) {
          const eq = tok.value.indexOf("=");
          flags.push(eq === -1 ? tok.value : tok.value.slice(0, eq));
        } else if (!tok.quoted && tok.value.startsWith("-") && tok.value.length > 1 && !/^-\d/.test(tok.value)) {
          for (const ch of tok.value.slice(1))
            flags.push(`-${ch}`);
        } else if (verb === undefined && flags.length === 0 && !tok.quoted && /^[a-z][a-z0-9_-]*$/.test(tok.value)) {
          verb = tok.value;
        }
      }
      results.push({ file: fileRel, line: lineNo, bin: matchedBin, ...verb !== undefined ? { verb } : {}, flags });
    }
  };
  for (let i = 0;i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!inFence) {
      if (SHELL_FENCE_RE.test(trimmed))
        inFence = true;
      continue;
    }
    if (trimmed.startsWith("```")) {
      if (acc.length > 0)
        flushLine(acc, accLine);
      acc = "";
      inFence = false;
      continue;
    }
    if (acc.length === 0)
      accLine = i + 1;
    if (line.trimEnd().endsWith("\\")) {
      acc += `${line.trimEnd().slice(0, -1)} `;
    } else {
      flushLine(`${acc}${line}`, accLine);
      acc = "";
    }
  }
  return results;
}

// src/packs/launch-readiness/cli-parity.ts
var BUILTIN_VERBS = new Set(["help", "version"]);
function extractFlagsFromText(text) {
  const flags = new Set;
  for (const m of text.matchAll(/(?:^|[\s,[\](|])(--[a-z][a-z0-9-]*)/g)) {
    flags.add(m[1]);
  }
  for (const m of text.matchAll(/(?:^|[\s,[\](|])(-[A-Za-z])(?=[\s,[\])|<>=]|$)/g)) {
    flags.add(m[1]);
  }
  return flags;
}
function extractCommandsFromHelp(text) {
  const commands = new Set;
  const lines = text.split(`
`);
  let inCommands = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(?:commands|subcommands):?$/i.test(trimmed)) {
      inCommands = true;
      continue;
    }
    if (inCommands) {
      if (trimmed.length === 0) {
        if (commands.size > 0)
          inCommands = false;
        continue;
      }
      if (!/^\s+/.test(line) && /^[A-Z][A-Za-z\s]+:?$/.test(trimmed)) {
        inCommands = false;
        continue;
      }
      const left = trimmed.split(/\s{2,}/)[0] ?? "";
      for (const part of left.split(",")) {
        const tok = part.trim().split(/\s+/)[0] ?? "";
        if (/^[a-z][a-z0-9_-]*$/.test(tok))
          commands.add(tok);
      }
    }
  }
  return commands;
}
function buildHelpTree(binArgv, ctx) {
  const top = runCommand([...binArgv, "--help"], { cwd: ctx.cwd, env: ctx.env, timeoutMs: 15000 });
  if (top.notFound)
    return `Binary executable not found: ${binArgv.join(" ")}`;
  const topOut = `${top.stdout}
${top.stderr}`;
  if (top.status !== 0 && topOut.trim().length === 0) {
    return `Binary --help failed with status ${top.status}`;
  }
  const commands = extractCommandsFromHelp(topOut);
  const globalFlags = extractFlagsFromText(topOut);
  globalFlags.add("--help");
  globalFlags.add("-h");
  const subcommandFlags = new Map;
  for (const cmd of commands) {
    const flags = new Set(globalFlags);
    const subHelp = runCommand([...binArgv, cmd, "--help"], { cwd: ctx.cwd, env: ctx.env, timeoutMs: 1e4 });
    const subHelpText = `${subHelp.stdout}
${subHelp.stderr}`;
    for (const f of extractFlagsFromText(subHelpText))
      flags.add(f);
    if (subHelp.status !== 0 || /unknown flag:\s*--help/i.test(subHelpText)) {
      const bare = runCommand([...binArgv, cmd], { cwd: ctx.cwd, env: ctx.env, timeoutMs: 1e4 });
      for (const f of extractFlagsFromText(`${bare.stdout}
${bare.stderr}`))
        flags.add(f);
    }
    subcommandFlags.set(cmd, flags);
  }
  return { commands, globalFlags, subcommandFlags };
}
function collectMarkdownFiles(cwd, configured) {
  if (configured !== undefined)
    return configured.filter((p) => existsSync5(resolve3(cwd, p)));
  const out = [];
  if (existsSync5(join4(cwd, "README.md")))
    out.push("README.md");
  const docsDir = join4(cwd, "docs");
  const walk = (dir) => {
    if (!existsSync5(dir))
      return;
    for (const entry of readdirSync3(dir).sort()) {
      const full = join4(dir, entry);
      const st = statSync4(full, { throwIfNoEntry: false });
      if (st?.isDirectory())
        walk(full);
      else if (st?.isFile() && entry.endsWith(".md"))
        out.push(relative3(cwd, full).replaceAll("\\", "/"));
    }
  };
  walk(docsDir);
  return out;
}
function runPublicCliParityCheck(config, ctx) {
  const pkgDirOverride = typeof config.package_dir === "string" ? config.package_dir : undefined;
  const pkg = discoverPackage(ctx.cwd, pkgDirOverride);
  const binNames = new Set;
  const binArgvs = new Map;
  const binPathBasenames = new Map;
  if (Array.isArray(config.command) && config.command.every((x) => typeof x === "string") && typeof config.bin_name === "string") {
    binNames.add(config.bin_name);
    binArgvs.set(config.bin_name, config.command);
  } else if (pkg !== null && Object.keys(pkg.bins).length > 0) {
    for (const [name, relBin] of Object.entries(pkg.bins)) {
      const absBin = resolve3(pkg.packageDir, relBin);
      if (!existsSync5(absBin)) {
        return {
          verdict: "fail",
          evidence: {
            kind: "check-output",
            summary: `Declared CLI binary "${name}" does not exist at ${relBin}`,
            diagnostics: [{ code: "cli_binary_missing", severity: "error", message: `Missing binary "${name}" at ${relBin}` }]
          }
        };
      }
      binNames.add(name);
      binArgvs.set(name, resolveBinArgv(absBin));
      binPathBasenames.set(binBasename(relBin), name);
    }
  } else {
    return {
      verdict: "fail",
      evidence: {
        kind: "check-output",
        summary: "No package.json bin entry or config.command found for CLI parity check",
        diagnostics: [{ code: "cli_binary_missing", severity: "error", message: "Declare package.json bin or config.command" }]
      }
    };
  }
  const trees = new Map;
  for (const [name, argv] of binArgvs) {
    const built = buildHelpTree(argv, ctx);
    if (typeof built === "string") {
      return {
        verdict: "fail",
        evidence: {
          kind: "check-output",
          summary: built,
          diagnostics: [{ code: "cli_binary_missing", severity: "error", message: built }]
        }
      };
    }
    trees.set(name, built);
  }
  const docFiles = collectMarkdownFiles(ctx.cwd, Array.isArray(config.doc_files) ? config.doc_files.filter((x) => typeof x === "string") : undefined);
  const diagnostics = [];
  let checkedInvocations = 0;
  for (const rel of docFiles) {
    const content = readFileSync3(resolve3(ctx.cwd, rel), "utf8");
    const invocations = parseDocCliInvocations(rel, content, binNames, binPathBasenames);
    for (const inv of invocations) {
      checkedInvocations++;
      const tree = trees.get(inv.bin);
      if (inv.verb !== undefined && tree.commands.size > 0 && !tree.commands.has(inv.verb) && !BUILTIN_VERBS.has(inv.verb)) {
        diagnostics.push({
          code: "cli_parity_failed",
          severity: "error",
          path: inv.file,
          line: inv.line,
          message: `Documented verb "${inv.bin} ${inv.verb}" is absent from --help (known: ${[...tree.commands].sort().join(", ")})`
        });
        continue;
      }
      const allowedFlags = inv.verb !== undefined && tree.subcommandFlags.has(inv.verb) ? tree.subcommandFlags.get(inv.verb) : tree.globalFlags;
      for (const flag of inv.flags) {
        if (!allowedFlags.has(flag)) {
          diagnostics.push({
            code: "cli_parity_failed",
            severity: "error",
            path: inv.file,
            line: inv.line,
            message: `Documented flag "${flag}" on "${inv.bin}${inv.verb ? ` ${inv.verb}` : ""}" is absent from --help`
          });
        }
      }
    }
  }
  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed ? `Verified ${checkedInvocations} documented CLI invocation(s) across ${docFiles.length} doc file(s)` : `Found ${diagnostics.length} CLI parity mismatch(es) across ${docFiles.length} doc file(s)`,
      details: {
        bins: [...binNames].sort(),
        doc_files: docFiles,
        checked_invocations: checkedInvocations
      },
      ...diagnostics.length > 0 ? { diagnostics } : {}
    }
  };
}

// src/packs/launch-readiness/internal-leak.ts
import { existsSync as existsSync6, lstatSync, readdirSync as readdirSync4, readFileSync as readFileSync4, realpathSync } from "node:fs";
import { join as join5, relative as relative4, resolve as resolve4 } from "node:path";

// src/packs/launch-readiness/leak-rules.ts
var STANDARD_PREFIXES = new Set([
  "ABC",
  "AES",
  "ANSI",
  "API",
  "APR",
  "ASCII",
  "AUG",
  "CD",
  "CI",
  "CLI",
  "CRLF",
  "CVE",
  "CWE",
  "DB",
  "DEC",
  "DER",
  "DNS",
  "ECDSA",
  "EIP",
  "EOF",
  "ERC",
  "ES",
  "EXAMPLE",
  "FEB",
  "FS",
  "HTML",
  "HTTP",
  "ID",
  "IO",
  "IP",
  "IPC",
  "ISO",
  "JAN",
  "JSON",
  "JUL",
  "JUN",
  "JWK",
  "JWS",
  "JWT",
  "MAR",
  "MAY",
  "MIT",
  "NFR",
  "NOV",
  "NPM",
  "OCT",
  "OIDC",
  "OK",
  "OS",
  "OSS",
  "POSIX",
  "PR",
  "RFC",
  "RPC",
  "RSA",
  "SDK",
  "SEP",
  "SHA",
  "SQL",
  "SSL",
  "TCP",
  "TLS",
  "TTY",
  "UDP",
  "UI",
  "ULID",
  "URI",
  "URL",
  "UTF",
  "UUID",
  "UX",
  "VM",
  "YAML"
]);
var DEVICE_USER_CODE_RE = /(?:user_code["']?\s*[:=]\s*["']|[?&]code=)([A-Z]{2,6}-\d+)\b/g;
var DEFAULT_SKIP_PATHS = new Set([
  "bun.lock",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "dist/gates.mjs",
  "dist/gates-lib.mjs",
  "dist/gates-core.mjs",
  "scripts/scrub-check.ts",
  "src/packs/launch-readiness/internal-leak.ts",
  "src/packs/launch-readiness/leak-rules.ts",
  "src/core/redact.ts"
]);
var DEFAULT_FORBIDDEN_DOMAINS = [
  ".svc.cluster.local",
  ".workers.dev",
  ".run.app",
  ".cloudfunctions.net",
  ".appspot.com",
  "linear.app/"
];
var DEFAULT_FORBIDDEN_PATHS = [
  "thoughts/",
  ".claude/worktrees/",
  "secretmanager.googleapis",
  "keyRings/",
  "cryptoKeys/",
  "vault://",
  "gs://",
  "s3://"
];
var TRACKER_KEY_RE = /\b([A-Z]{2,6})-(\d+)\b/g;
var SECRET_LITERAL_RE = new RegExp([
  String.raw`\bgh[pousr]_[A-Za-z0-9]{36,}`,
  String.raw`\bgithub_pat_[A-Za-z0-9_]{22,}`,
  String.raw`\b(?:AKIA|ASIA)[0-9A-Z]{16}\b`,
  String.raw`\bxox[baprs]-[0-9A-Za-z-]{10,}`,
  String.raw`\bsk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{20,}`,
  String.raw`\bAIza[0-9A-Za-z_-]{35}`
].join("|"), "g");
var PEM_BEGIN = "-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY-----";
var PEM_END = "-----END [A-Z0-9 ]{0,40}PRIVATE KEY-----";
var KEY_CHAR = String.raw`(?:[A-Za-z0-9+/=]|\\\/)`;
var keyRunHas = (wanted) => `(?=${KEY_CHAR}{0,31}${wanted})`;
var PEM_PRIVATE_KEY_RE = new RegExp(`${PEM_BEGIN}(?:(?!-----(?:BEGIN|END) )[\\s\\S]){0,400}?` + `${keyRunHas("[A-Z]")}${keyRunHas("[a-z]")}${keyRunHas("[0-9]")}${KEY_CHAR}{32}(?:(?!-----BEGIN )[\\s\\S]){0,16384}?${PEM_END}`, "g");

// src/packs/launch-readiness/internal-leak.ts
var IGNORE_CONFIG_FILES = new Set([".gitignore", ".npmignore", ".dockerignore"]);
var isBinaryBuffer = (buf) => buf.subarray(0, 8000).includes(0);
function stringArray(raw) {
  return Array.isArray(raw) ? raw.filter((x) => typeof x === "string" && x.length > 0) : [];
}
function listFilesToScan(cwd, env) {
  const realRoot = realpathSync(cwd);
  const gitLs = runCommand(["git", "ls-files", "-z"], { cwd, env, timeoutMs: 15000 });
  const candidates = [];
  if (gitLs.status === 0) {
    for (const p of gitLs.stdout.split("\x00")) {
      if (p.length > 0)
        candidates.push(p);
    }
  } else {
    const walk = (dir) => {
      for (const entry of readdirSync4(dir).sort()) {
        if (entry === ".git" || entry === "node_modules" || entry === ".scratch" || entry === ".gates-tmp")
          continue;
        const full = join5(dir, entry);
        const st = lstatSync(full, { throwIfNoEntry: false });
        if (st === undefined || st.isSymbolicLink())
          continue;
        if (st.isDirectory())
          walk(full);
        else if (st.isFile())
          candidates.push(relative4(cwd, full).replaceAll("\\", "/"));
      }
    };
    walk(cwd);
  }
  const safe = [];
  for (const rel of candidates) {
    const full = resolve4(cwd, rel);
    const lst = lstatSync(full, { throwIfNoEntry: false });
    if (lst === undefined || !lst.isFile() || lst.isSymbolicLink())
      continue;
    try {
      const rp = realpathSync(full);
      if (rp !== realRoot && !rp.startsWith(`${realRoot}/`))
        continue;
    } catch {
      continue;
    }
    safe.push(rel);
  }
  return safe.sort();
}
function runZeroInternalLeakCheck(config, ctx) {
  const customPrefixes = stringArray(config.forbidden_prefixes).map((p) => p.replace(/-$/, "").toUpperCase());
  const allowedPrefixes = new Set([...STANDARD_PREFIXES, ...stringArray(config.allowed_prefixes).map((p) => p.toUpperCase())]);
  const domains = [...DEFAULT_FORBIDDEN_DOMAINS, ...stringArray(config.forbidden_domains)];
  const paths = [...DEFAULT_FORBIDDEN_PATHS, ...stringArray(config.forbidden_paths)];
  const terms = stringArray(config.forbidden_terms);
  const skipPaths = new Set([...DEFAULT_SKIP_PATHS, ...stringArray(config.allow_paths)]);
  const scanHistory = config.scan_history !== false;
  const maxFindings = 50;
  const diagnostics = [];
  const pushHit = (diag) => {
    if (diagnostics.length < maxFindings)
      diagnostics.push(diag);
  };
  const leadingCompoundAllowed = (line, index) => {
    if (index < 2 || line[index - 1] !== "-")
      return false;
    let start = index - 2;
    while (start > 0 && /[A-Z]/.test(line[start - 1]))
      start--;
    const head = line.slice(start, index - 1);
    return head.length >= 2 && allowedPrefixes.has(head) && (start === 0 || !/[A-Za-z0-9]/.test(line[start - 1]));
  };
  const scanText = (label, text) => {
    const deviceCodes = new Set;
    DEVICE_USER_CODE_RE.lastIndex = 0;
    for (const dm of text.matchAll(DEVICE_USER_CODE_RE)) {
      if (dm[1] !== undefined)
        deviceCodes.add(dm[1]);
    }
    const normalized = text.replace(/\r\n/g, `
`);
    for (const m of normalized.matchAll(PEM_PRIVATE_KEY_RE)) {
      pushHit({
        code: "internal_leak_detected",
        severity: "error",
        path: label,
        line: normalized.slice(0, m.index).split(`
`).length,
        message: "Secret literal detected: PEM private key block"
      });
    }
    const lines = normalized.split(`
`);
    for (let i = 0;i < lines.length && diagnostics.length < maxFindings; i++) {
      const line = lines[i];
      const lower = line.toLowerCase();
      const lineNo = i + 1;
      TRACKER_KEY_RE.lastIndex = 0;
      for (const m of line.matchAll(TRACKER_KEY_RE)) {
        const prefix = m[1];
        const idx = m.index ?? 0;
        const isCustomForbidden = customPrefixes.includes(prefix);
        const isExempt = !isCustomForbidden && (allowedPrefixes.has(prefix) || deviceCodes.has(m[0]) || leadingCompoundAllowed(line, idx));
        if (!isExempt) {
          pushHit({
            code: "internal_leak_detected",
            severity: "error",
            path: label,
            line: lineNo,
            message: `Forbidden tracker key (${m[0]}) detected: ${redact(line.trim()).text.slice(0, 120)}`
          });
        }
      }
      for (const prefix of customPrefixes) {
        const re = new RegExp(`(?:^|[^a-z0-9])${prefix.toLowerCase()}-\\d+(?:[^a-z0-9]|$)`);
        if (re.test(lower) && !new RegExp(`\\b${prefix}-\\d+\\b`).test(line)) {
          pushHit({
            code: "internal_leak_detected",
            severity: "error",
            path: label,
            line: lineNo,
            message: `Forbidden lowercase tracker key (${prefix}-*) detected`
          });
        }
      }
      for (const dom of domains) {
        if (lower.includes(dom.toLowerCase())) {
          pushHit({
            code: "internal_leak_detected",
            severity: "error",
            path: label,
            line: lineNo,
            message: `Internal domain/host "${dom}" detected`
          });
        }
      }
      if (!IGNORE_CONFIG_FILES.has(label)) {
        for (const privPath of paths) {
          if (lower.includes(privPath.toLowerCase())) {
            pushHit({
              code: "internal_leak_detected",
              severity: "error",
              path: label,
              line: lineNo,
              message: `Private path "${privPath}" detected`
            });
          }
        }
      }
      for (const term of terms) {
        if (lower.includes(term.toLowerCase())) {
          pushHit({
            code: "internal_leak_detected",
            severity: "error",
            path: label,
            line: lineNo,
            message: `Forbidden internal term "${term}" detected`
          });
        }
      }
      SECRET_LITERAL_RE.lastIndex = 0;
      if (SECRET_LITERAL_RE.test(line)) {
        pushHit({
          code: "internal_leak_detected",
          severity: "error",
          path: label,
          line: lineNo,
          message: `Secret literal detected: ${redact(line.trim()).text.slice(0, 120)}`
        });
      }
    }
  };
  const files = listFilesToScan(ctx.cwd, ctx.env);
  let filesScanned = 0;
  for (const rel of files) {
    if (skipPaths.has(rel))
      continue;
    scanText(rel, rel);
    const full = resolve4(ctx.cwd, rel);
    if (!existsSync6(full))
      continue;
    const buf = readFileSync4(full);
    if (isBinaryBuffer(buf))
      continue;
    filesScanned++;
    scanText(rel, buf.toString("utf8"));
  }
  let commitsScanned = 0;
  if (scanHistory) {
    const log = runCommand(["git", "log", "--format=%H%x1e%B%x1d", "-n", "200"], {
      cwd: ctx.cwd,
      env: ctx.env,
      timeoutMs: 15000
    });
    if (log.status === 0) {
      for (const record of log.stdout.split("\x1D")) {
        const sep = record.indexOf("\x1E");
        if (sep === -1)
          continue;
        const sha = record.slice(0, sep).trim();
        const msg = record.slice(sep + 1);
        if (sha.length === 0)
          continue;
        commitsScanned++;
        scanText(`commit:${sha.slice(0, 10)}`, msg);
      }
    }
  }
  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed ? `Zero internal leaks across ${filesScanned} file(s) and ${commitsScanned} commit message(s)` : `Detected ${diagnostics.length} internal leak finding(s)`,
      details: { files_scanned: filesScanned, commits_scanned: commitsScanned, findings: diagnostics.length },
      ...diagnostics.length > 0 ? { diagnostics } : {}
    }
  };
}

// node_modules/effect/dist/Pipeable.js
var pipeArguments = (self, args) => {
  let ret = self;
  for (let i = 0;i < args.length; i++)
    ret = args[i](ret);
  return ret;
};
var Prototype = {
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var Class = /* @__PURE__ */ function() {
  function PipeableBase() {}
  PipeableBase.prototype = Prototype;
  return PipeableBase;
}();

// node_modules/effect/dist/Function.js
var dual = function(arity, body) {
  switch (arity) {
    case 0:
    case 1:
      throw new RangeError(`Invalid arity ${arity}`);
    case 2:
      return function(a, b) {
        if (arguments.length >= 2) {
          return body(a, b);
        }
        return function(self) {
          return body(self, a);
        };
      };
    case 3:
      return function(a, b, c) {
        if (arguments.length >= 3) {
          return body(a, b, c);
        }
        return function(self) {
          return body(self, a, b);
        };
      };
  }
  return function() {
    if (typeof arity === "function" ? arity(arguments) : arguments.length >= arity) {
      return body.apply(this, arguments);
    }
    const args = Array.prototype.slice.call(arguments);
    return (self) => body(self, ...args);
  };
};
var identity2 = (a) => a;
var constant = (value) => () => value;
var constTrue = /* @__PURE__ */ constant(true);
var constFalse = /* @__PURE__ */ constant(false);
var constUndefined = /* @__PURE__ */ constant(undefined);
var constVoid = constUndefined;
function memoize(f) {
  const cache = new WeakMap;
  return (a) => {
    const cached = cache.get(a);
    if (cached !== undefined)
      return cached;
    const result = f(a);
    cache.set(a, result);
    return result;
  };
}
function memoizeIdempotent(f) {
  const cache = new WeakMap;
  return (a) => {
    const cached = cache.get(a);
    if (cached !== undefined)
      return cached;
    const result = f(a);
    cache.set(a, result);
    if (result !== a) {
      cache.set(result, result);
    }
    return result;
  };
}

// node_modules/effect/dist/internal/equal.js
var errorSiteKeys = ["line", "column", "sourceURL", "originalLine", "originalColumn"];
var ownKeys = (obj) => {
  const names = Object.getOwnPropertyNames(obj);
  const syms = Object.getOwnPropertySymbols(obj);
  return syms.length > 0 ? [...names, ...syms] : names;
};
var getAllObjectKeys = (obj) => {
  const own = ownKeys(obj);
  const proto = Object.getPrototypeOf(obj);
  if (proto === Object.prototype || proto === null)
    return own;
  const keys = new Set(own);
  if (obj instanceof Error) {
    keys.delete("stack");
    for (const key of errorSiteKeys) {
      if (!Object.prototype.propertyIsEnumerable.call(obj, key))
        keys.delete(key);
    }
  }
  let current = proto;
  while (current !== null && current !== Object.prototype) {
    for (const key of ownKeys(current))
      keys.add(key);
    current = Object.getPrototypeOf(current);
  }
  if (typeof obj.constructor === "function" && proto === obj.constructor.prototype) {
    keys.delete("constructor");
  }
  return keys;
};
var byReferenceInstances = /* @__PURE__ */ new WeakSet;
var isDomReference = (u) => {
  for (let p = Object.getPrototypeOf(u);p !== null; p = Object.getPrototypeOf(p)) {
    if (Object.hasOwn(p, "DOCUMENT_NODE") && Object.hasOwn(p, "nodeType") || Object.getOwnPropertyDescriptor(p, Symbol.toStringTag)?.value === "AbstractRange" || Object.hasOwn(p, "compareBoundaryPoints") && Object.hasOwn(p, "startOffset"))
      return true;
  }
  return false;
};
var objectKind = (u) => Array.isArray(u) ? 5 : ArrayBuffer.isView(u) ? u instanceof DataView ? 7 : 6 : Object.getPrototypeOf(u) === Object.prototype ? 0 : u instanceof Date ? 1 : u instanceof RegExp ? 2 : u instanceof Map ? 3 : u instanceof Set ? 4 : u instanceof ArrayBuffer ? 8 : typeof SharedArrayBuffer !== "undefined" && u instanceof SharedArrayBuffer ? 9 : 0;
var toBytes = (u, kind) => {
  try {
    return kind === 7 ? new Uint8Array(u.buffer, u.byteOffset, u.byteLength) : new Uint8Array(u);
  } catch {
    return;
  }
};
var backEdges = 0;
var addBackEdge = () => {
  backEdges++;
};
var hashCache = /* @__PURE__ */ new WeakMap;
var mix = (h) => {
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return h ^ h >>> 16;
};
var combine = (self, b) => mix(Math.imul(self, 2654435761) + Math.imul(b, 2246822507));

// node_modules/effect/dist/internal/predicate.js
var hasProperty = (self, property) => (typeof self === "object" && self !== null || typeof self === "function") && property in self;

// node_modules/effect/dist/Hash.js
var symbol = "~effect/Hash";
var hash = (self) => {
  switch (typeof self) {
    case "number":
      return number(self);
    case "bigint":
      return string(self.toString(10));
    case "string":
      return string(self);
    case "function":
    case "object": {
      if (self === null) {
        break;
      }
      const kind = objectKind(self);
      if (kind === 1) {
        if (Number.isNaN(self.getTime())) {
          return string("Invalid Date");
        }
        return string(self.toISOString());
      } else if (kind === 2) {
        return string(self.toString());
      } else {
        if (byReferenceInstances.has(self)) {
          return random(self);
        }
        const cached = hashCache.get(self);
        if (cached !== undefined) {
          return cached;
        }
        if (visitedObjects.has(self)) {
          addBackEdge();
          return string("[Circular]");
        }
        visitedObjects.add(self);
        const seen = backEdges;
        let h;
        try {
          if (isHash(self)) {
            h = self[symbol]();
          } else if (typeof self === "function") {
            h = random(self);
          } else if (kind >= 7) {
            const bytes = toBytes(self, kind);
            h = bytes === undefined ? random(self) : hashIndexed(bytes);
          } else if (kind >= 5) {
            h = hashIndexed(self);
          } else if (kind === 3) {
            h = hashUnordered(mapSeed, self, hashMapEntry);
          } else if (kind === 4) {
            h = hashUnordered(setSeed, self, hashSetElement);
          } else {
            h = isDomReference(self) ? random(self) : structure(self);
          }
        } finally {
          visitedObjects.delete(self);
        }
        if (seen === backEdges) {
          hashCache.set(self, h);
        }
        return h;
      }
    }
  }
  return optimize(mix(string(String(self))));
};
var random = (self) => {
  let h = randomHashCache.get(self);
  if (h === undefined) {
    randomHashCache.set(self, h = optimize(Math.random() * 4294967296 | 0));
  }
  return h;
};
var combine2 = /* @__PURE__ */ dual(2, combine);
var optimize = (n) => n & 3221225471 | n >>> 1 & 1073741824;
var isHash = (u) => hasProperty(u, symbol) && typeof u[symbol] === "function";
var float64 = /* @__PURE__ */ new DataView(/* @__PURE__ */ new ArrayBuffer(8));
var number = (n) => {
  const h = n | 0;
  if (h === n) {
    return optimize(h);
  }
  float64.setFloat64(0, n !== n ? NaN : n);
  return optimize(combine(float64.getInt32(0), float64.getInt32(4)));
};
var string = (str) => {
  let h = 5381, i = str.length;
  while (i) {
    h = h * 33 ^ str.charCodeAt(--i);
  }
  return optimize(h);
};
var structureKeys = (o, keys) => hashUnordered(12289, keys, (key) => combine(hash(key), hash(o[key])));
var structure = (o) => structureKeys(o, getAllObjectKeys(o));
var hashUnordered = (seed, iter, f) => {
  let h = seed;
  for (const element of iter) {
    h ^= f(element);
  }
  return optimize(h);
};
var array = (arr) => {
  let h = 6151;
  for (const element of arr) {
    h = combine(h, hash(element));
  }
  return optimize(h);
};
var hashIndexed = (arr) => {
  let h = 6151;
  for (let i = 0;i < arr.length; i++) {
    h = combine(h, hash(arr[i]));
  }
  return optimize(h);
};
var mapSeed = /* @__PURE__ */ string("Map");
var setSeed = /* @__PURE__ */ string("Set");
var hashMapEntry = ([k, v]) => combine(hash(k), hash(v));
var hashSetElement = (element) => combine(setSeed, hash(element));
var randomHashCache = /* @__PURE__ */ new WeakMap;
var visitedObjects = /* @__PURE__ */ new WeakSet;

// node_modules/effect/dist/Equal.js
var symbol2 = "~effect/Equal";
function equals() {
  if (arguments.length === 1) {
    return (self) => compareBoth(self, arguments[0]);
  }
  return compareBoth(arguments[0], arguments[1]);
}
function compareBoth(self, that) {
  if (self == null || that == null)
    return self === that;
  const selfType = typeof self;
  if (selfType !== "object" && selfType !== "function") {
    return self === that || self !== self && that !== that;
  }
  if (self === that) {
    if (pathLeft.length > 0 && !hashCache.has(self))
      hash(self);
    return true;
  }
  if (selfType !== typeof that || byReferenceInstances.has(self) || byReferenceInstances.has(that)) {
    return false;
  }
  return compareObjects(self, that);
}
function compareObjects(self, that) {
  const depth = pathLeft.length;
  const prev = seen.get(self);
  if (prev === that)
    return true;
  let known;
  if (!depth || prev !== undefined) {
    known = results.get(self);
    const cached = known?.get(that);
    if (cached !== undefined)
      return cached;
  }
  let revisited = false;
  for (let i = depth;i-- > 0; ) {
    const sameLeft = pathLeft[i] === self;
    if (sameLeft || pathRight[i] === that) {
      addBackEdge();
      if (sameLeft && pathRight[i] === that)
        return true;
      revisited = true;
    }
  }
  if (revisited && hash(self) !== hash(that))
    return false;
  const seenBack = backEdges;
  pathLeft.push(self);
  pathRight.push(that);
  let result;
  try {
    result = compareStructure(self, that);
  } finally {
    pathLeft.pop();
    pathRight.pop();
    if (!depth)
      seen.clear();
  }
  if (seenBack !== backEdges)
    return result && hash(self) === hash(that);
  if (depth && prev === undefined) {
    if (result)
      seen.set(self, that);
  } else {
    if (!known)
      results.set(self, known = new WeakMap);
    known.set(that, result);
  }
  return result;
}
var pathLeft = [];
var pathRight = [];
var seen = /* @__PURE__ */ new Map;
var results = /* @__PURE__ */ new WeakMap;
function compareStructure(self, that) {
  const selfHash = hashCache.get(self);
  if (selfHash !== undefined && selfHash !== (hashCache.get(that) ?? selfHash))
    return false;
  const kind = objectKind(self);
  if (kind === 1 || kind === 2) {
    if (objectKind(that) !== kind)
      return false;
    if (kind === 2)
      return self.toString() === that.toString();
    if (hash(self) !== hash(that))
      return false;
    const a = self.getTime();
    const b = that.getTime();
    return a === b || a !== a && b !== b;
  }
  const bothEquals = isEqual(self);
  if (bothEquals !== isEqual(that) || typeof self === "function" && !bothEquals) {
    return false;
  }
  if ((bothEquals || isHash(self) || isHash(that)) && hash(self) !== hash(that)) {
    return false;
  }
  if (bothEquals) {
    return self[symbol2](that);
  }
  if (kind !== objectKind(that)) {
    return false;
  }
  if (kind >= 7) {
    const selfBytes = toBytes(self, kind);
    const thatBytes = toBytes(that, kind);
    return selfBytes !== undefined && thatBytes !== undefined && compareTypedArrays(selfBytes, thatBytes);
  } else if (kind === 5) {
    return compareArrays(self, that);
  } else if (kind === 6) {
    return self.byteLength === that.byteLength && compareTypedArrays(self, that);
  } else if (kind === 3) {
    return self.size === that.size && compareHashed(self, that, entryHash, equalEntries);
  } else if (kind === 4) {
    return self.size === that.size && compareHashed(self, that, hash, compareBoth);
  }
  return !isDomReference(self) && !isDomReference(that) && compareRecords(self, that);
}
function compareArrays(self, that) {
  if (self.length !== that.length) {
    return false;
  }
  for (let i = 0;i < self.length; i++) {
    if (!compareBoth(self[i], that[i])) {
      return false;
    }
  }
  return true;
}
function compareTypedArrays(self, that) {
  if (self.length !== that.length) {
    return false;
  }
  for (let i = 0;i < self.length; i++) {
    if (self[i] !== that[i]) {
      return false;
    }
  }
  return true;
}
function compareRecords(self, that) {
  const selfKeys = getAllObjectKeys(self);
  const thatKeys = getAllObjectKeys(that);
  const thatIsSet = thatKeys instanceof Set;
  if ((selfKeys instanceof Set ? selfKeys.size : selfKeys.length) !== (thatIsSet ? thatKeys.size : thatKeys.length)) {
    return false;
  }
  for (const key of selfKeys) {
    if (!(thatIsSet ? thatKeys.has(key) : Object.hasOwn(that, key)) || !compareBoth(self[key], that[key])) {
      return false;
    }
  }
  return true;
}
function compareHashed(self, that, hashOf, equivalent) {
  const groups = new Map;
  let remaining = 0;
  for (const item of that) {
    const h = hashOf(item);
    const group = groups.get(h);
    if (group)
      group.push(item);
    else
      groups.set(h, [item]);
    remaining++;
  }
  outer:
    for (const item of self) {
      const group = groups.get(hashOf(item));
      if (group) {
        for (let i = 0;i < group.length; i++) {
          if (equivalent(item, group[i])) {
            group[i] = group[group.length - 1];
            group.pop();
            remaining--;
            continue outer;
          }
        }
      }
      return false;
    }
  return remaining === 0;
}
var entryHash = (entry) => hash(entry[0]);
var equalEntries = (self, that) => compareBoth(self[0], that[0]) && compareBoth(self[1], that[1]);
var isEqual = (u) => hasProperty(u, symbol2) && typeof u[symbol2] === "function";

// node_modules/effect/dist/internal/record.js
function ownEnumerableKeys(self) {
  const keys = Object.keys(self);
  for (const key of Object.getOwnPropertySymbols(self)) {
    if (Object.prototype.propertyIsEnumerable.call(self, key)) {
      keys.push(key);
    }
  }
  return keys;
}
function assignProperty(self, key, value) {
  if (key === "__proto__") {
    Object.defineProperty(self, key, {
      value,
      writable: true,
      enumerable: true,
      configurable: true
    });
  } else {
    self[key] = value;
  }
}
function assignProperties(self, source) {
  if (!Object.hasOwn(source, "__proto__")) {
    Object.assign(self, source);
    return;
  }
  for (const key of ownEnumerableKeys(source)) {
    assignProperty(self, key, source[key]);
  }
}

// node_modules/effect/dist/internal/array.js
var isArrayNonEmpty = (self) => self.length > 0;

// node_modules/effect/dist/internal/count.js
var normalize = (n) => n > 0 ? Math.floor(n) : 0;
var normalizeNonEmpty = (n) => Math.max(1, normalize(n));

// node_modules/effect/dist/Predicate.js
function isString(input) {
  return typeof input === "string";
}
function isNumber(input) {
  return typeof input === "number";
}
function isFunction(input) {
  return typeof input === "function";
}
function isNotNullish(input) {
  return input != null;
}
function isUnknown(_) {
  return true;
}
function isObjectKeyword(input) {
  return typeof input === "object" && input !== null || isFunction(input);
}
var hasProperty2 = /* @__PURE__ */ dual(2, hasProperty);

// node_modules/effect/dist/Redactable.js
var symbolRedactable = /* @__PURE__ */ Symbol.for("~effect/Redactable");
var isRedactable = (u) => hasProperty2(u, symbolRedactable);
function redact2(u) {
  if (isRedactable(u))
    return getRedacted(u);
  return u;
}
function getRedacted(redactable) {
  return redactable[symbolRedactable](globalThis[currentFiberTypeId]?.context ?? emptyContext);
}
var currentFiberTypeId = "~effect/Fiber/currentFiber";
var emptyMap = /* @__PURE__ */ new Map;
var emptyContext = {
  "~effect/Context": {},
  base: emptyMap,
  depth: 0,
  mapUnsafe: emptyMap,
  pipe() {
    return pipeArguments(this, arguments);
  }
};

// node_modules/effect/dist/Formatter.js
function format(input, options) {
  const space = options?.space ?? 0;
  const ancestors = new WeakSet;
  const gap = !space ? "" : typeof space === "number" ? " ".repeat(space) : space;
  const ind = (d) => gap.repeat(d);
  const wrap = (v, body) => {
    const ctor = v?.constructor;
    return ctor && ctor !== Object.prototype.constructor && ctor.name ? `${ctor.name}(${body})` : body;
  };
  const ownKeys = (o) => {
    try {
      return Reflect.ownKeys(o);
    } catch {
      return ["[ownKeys threw]"];
    }
  };
  function recur(v, d = 0) {
    try {
      return recurUnsafe(v, d);
    } catch {
      if (typeof v === "object" && v !== null || typeof v === "function")
        ancestors.delete(v);
      return "[inspection threw]";
    }
  }
  function recurUnsafe(v, d = 0) {
    if (typeof v === "string")
      return JSON.stringify(v);
    if (typeof v === "number" || v == null || typeof v === "boolean" || typeof v === "symbol")
      return String(v);
    if (typeof v === "bigint")
      return String(v) + "n";
    if (typeof v === "object" || typeof v === "function") {
      if (ancestors.has(v))
        return CIRCULAR;
      ancestors.add(v);
      let output;
      if (symbolRedactable in v) {
        output = recur(getRedacted(v), d);
      } else if (Array.isArray(v)) {
        output = !gap || v.length <= 1 ? `[${v.map((x) => recur(x, d)).join(",")}]` : `[
${ind(d + 1)}${v.map((x) => recur(x, d + 1)).join(`,
` + ind(d + 1))}
${ind(d)}]`;
      } else if (v instanceof Date) {
        output = formatDate(v);
      } else if (!options?.ignoreToString && hasProperty(v, "toString") && typeof v["toString"] === "function" && v["toString"] !== Object.prototype.toString && v["toString"] !== Array.prototype.toString) {
        const s = safeToString(v);
        output = v instanceof Error && v.cause !== undefined ? `${s} (cause: ${recur(v.cause, d)})` : s;
      } else if (Symbol.iterator in v) {
        output = `${v.constructor.name}(${recur(Array.from(v), d)})`;
      } else {
        const keys = ownKeys(v);
        if (!gap || keys.length <= 1) {
          const body = `{${keys.map((k) => `${formatPropertyKey(k)}:${recur(safeGet(v, k), d)}`).join(",")}}`;
          output = wrap(v, body);
        } else {
          const body = `{
${keys.map((k) => `${ind(d + 1)}${formatPropertyKey(k)}: ${recur(safeGet(v, k), d + 1)}`).join(`,
`)}
${ind(d)}}`;
          output = wrap(v, body);
        }
      }
      ancestors.delete(v);
      return output;
    }
    return String(v);
  }
  return recur(input, 0);
}
var CIRCULAR = "[Circular]";
function formatPropertyKey(name) {
  return typeof name === "string" ? JSON.stringify(name) : String(name);
}
function formatPath(path) {
  return path.map((key) => `[${formatPropertyKey(key)}]`).join("");
}
function formatDate(date) {
  try {
    return date.toISOString();
  } catch {
    return "Invalid Date";
  }
}
function safeToString(input) {
  try {
    const s = input.toString();
    return typeof s === "string" ? s : String(s);
  } catch {
    return "[toString threw]";
  }
}
function safeGet(input, key) {
  try {
    return input[key];
  } catch {
    return "[property access threw]";
  }
}
function formatJson(input, options) {
  const ancestors = [];
  let sources;
  return JSON.stringify(input, function(key, value) {
    const original = Object.getOwnPropertyDescriptor(sources?.get(this) ?? this, key)?.value;
    const redacted = hasProperty(original, symbolRedactable) ? redact2(original) : redact2(value);
    if (typeof redacted === "bigint") {
      return format(redacted);
    }
    if (typeof redacted !== "object" || redacted === null) {
      return redacted;
    }
    const current = redacted instanceof Error && !hasProperty(redacted, "toJSON") ? {
      ...redacted,
      name: redacted.name,
      message: redacted.message
    } : redacted;
    while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) {
      ancestors.pop();
    }
    if (ancestors.includes(redacted)) {
      return;
    }
    ancestors.push(redacted);
    if (current !== redacted) {
      ancestors.push(current);
    }
    if (!hasGetter(current) || isJsonPrimitiveWrapper(current)) {
      return current;
    }
    const view = redactingView(current);
    (sources ??= new WeakMap).set(view, current);
    ancestors.push(view);
    return view;
  }, options?.space) ?? "null";
}
var lookupGetter = Object.prototype.__lookupGetter__;
function hasGetter(object) {
  const keys = Object.getOwnPropertyNames(object);
  for (let i = 0;i < keys.length; i++) {
    const getter = lookupGetter !== undefined ? lookupGetter.call(object, keys[i]) : Object.getOwnPropertyDescriptor(object, keys[i])?.get;
    if (getter !== undefined) {
      return true;
    }
  }
  return false;
}
function redactingView(object) {
  const view = Array.isArray(object) ? [] : {};
  const keys = Array.isArray(object) ? Array.from({
    length: object.length
  }, (_, i) => String(i)) : Object.keys(object);
  for (const key of keys) {
    Object.defineProperty(view, key, {
      enumerable: true,
      get: () => {
        const value = Reflect.get(object, key);
        return Object.getOwnPropertyDescriptor(object, key)?.get !== undefined ? redact2(value) : value;
      }
    });
  }
  return view;
}
function isJsonPrimitiveWrapper(object) {
  for (const valueOf of [Number.prototype.valueOf, Boolean.prototype.valueOf, String.prototype.valueOf]) {
    try {
      Reflect.apply(valueOf, object, []);
      return true;
    } catch {}
  }
  return false;
}

// node_modules/effect/dist/Inspectable.js
var NodeInspectSymbol = /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom");
var toJson = (input) => {
  try {
    input = redact2(input);
    if (hasProperty2(input, "toJSON") && isFunction(input["toJSON"]) && input["toJSON"].length === 0) {
      return input.toJSON();
    } else if (Array.isArray(input)) {
      return input.map(toJson);
    }
    return input;
  } catch {
    return "[toJSON threw]";
  }
};
var toStringUnknown = (u, whitespace = 2) => {
  if (typeof u === "string") {
    return u;
  }
  try {
    return typeof u === "object" ? formatJson(u, {
      space: whitespace
    }) : format(u, {
      space: whitespace
    });
  } catch {
    return String(u);
  }
};
var BaseProto = {
  toJSON() {
    return toJson(this);
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  },
  toString() {
    return format(this.toJSON());
  }
};

// node_modules/effect/dist/internal/stackTraceLimit.js
var isStackTraceLimitWritable = () => {
  const desc = Object.getOwnPropertyDescriptor(Error, "stackTraceLimit");
  if (desc === undefined) {
    return Object.isExtensible(Error);
  }
  return Object.hasOwn(desc, "writable") ? desc.writable === true : desc.set !== undefined;
};
var canWriteStackTraceLimit = /* @__PURE__ */ isStackTraceLimitWritable();
var getStackTraceLimit = () => Error.stackTraceLimit;
var setStackTraceLimit = (value) => {
  if (canWriteStackTraceLimit) {
    Error.stackTraceLimit = value;
  }
};

// node_modules/effect/dist/Utils.js
class SingleShotGen {
  constructor(self) {
    this.value = self;
    this.done = false;
  }
  next(a) {
    if (this.done) {
      this.value = a;
      return this;
    }
    this.done = true;
    return {
      value: this.value,
      done: false
    };
  }
}
var pickInternalCall = () => {
  const InternalTypeId = "~effect/Utils/internal";
  const standard = {
    [InternalTypeId]: (body) => {
      return body();
    }
  };
  const forced = {
    [InternalTypeId]: (body) => {
      try {
        return body();
      } finally {}
    }
  };
  const limit = getStackTraceLimit();
  if (limit === 0)
    return forced[InternalTypeId];
  setStackTraceLimit(2);
  const error = standard[InternalTypeId](() => new Error);
  setStackTraceLimit(limit);
  return error.stack?.includes(InternalTypeId) === true ? standard[InternalTypeId] : forced[InternalTypeId];
};
var internalCall = /* @__PURE__ */ pickInternalCall();

// node_modules/effect/dist/internal/core.js
var EffectTypeId = `~effect/Effect`;
var ExitTypeId = `~effect/Exit`;
var effectVariance = {
  _A: identity2,
  _E: identity2,
  _R: identity2
};
var identifier = `${EffectTypeId}/identifier`;
var args = `${EffectTypeId}/args`;
var evaluate = `${EffectTypeId}/evaluate`;
var contA = `${EffectTypeId}/successCont`;
var contE = `${EffectTypeId}/failureCont`;
var contAll = `${EffectTypeId}/ensureCont`;
var Yield = /* @__PURE__ */ Symbol.for("effect/Effect/Yield");
var PipeInspectableProto = {
  pipe() {
    return pipeArguments(this, arguments);
  },
  toJSON() {
    return {
      ...this
    };
  },
  toString() {
    return format(this.toJSON(), {
      ignoreToString: true,
      space: 2
    });
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
};
var StructuralProto = {
  [symbol]() {
    return structureKeys(this, ownEnumerableKeys(this));
  },
  [symbol2](that) {
    const selfKeys = ownEnumerableKeys(this);
    if (selfKeys.length !== ownEnumerableKeys(that).length)
      return false;
    for (const key of selfKeys) {
      if (!Object.prototype.propertyIsEnumerable.call(that, key) || !equals(this[key], that[key])) {
        return false;
      }
    }
    return true;
  }
};
var EffectProto = {
  [EffectTypeId]: effectVariance,
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  }
};
var isEffect = (u) => hasProperty(u, EffectTypeId);
var isExit = (u) => hasProperty(u, ExitTypeId);
var CauseTypeId = "~effect/Cause";
var CauseReasonTypeId = "~effect/Cause/Reason";
var isCause = (self) => hasProperty(self, CauseTypeId);
class CauseImpl {
  constructor(failures) {
    this[CauseTypeId] = CauseTypeId;
    this.reasons = failures;
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  toJSON() {
    return {
      _id: "Cause",
      reasons: this.reasons.map((f) => f.toJSON())
    };
  }
  toString() {
    return `Cause(${format(this.reasons)})`;
  }
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
  [symbol2](that) {
    return isCause(that) && this.reasons.length === that.reasons.length && this.reasons.every((e, i) => equals(e, that.reasons[i]));
  }
  [symbol]() {
    return array(this.reasons);
  }
}
var annotationsMap = /* @__PURE__ */ new WeakMap;
var annotateReasonMap = (reason, annotations, options) => {
  if (annotations.size === 0)
    return reason;
  const overwrite = options?.overwrite === true;
  const newAnnotations = new Map(reason.annotations);
  for (const [key, value] of annotations) {
    if (overwrite || !newAnnotations.has(key)) {
      newAnnotations.set(key, value);
    }
  }
  if (!overwrite && newAnnotations.size === reason.annotations.size)
    return reason;
  const self = Object.assign(Object.create(Object.getPrototypeOf(reason)), reason);
  self.annotations = newAnnotations;
  return self;
};

class ReasonBase {
  constructor(_tag, annotations, originalError) {
    if (annotations !== constEmptyAnnotations && typeof originalError === "object" && originalError !== null && annotations.size > 0) {
      const prevAnnotations = annotationsMap.get(originalError);
      if (prevAnnotations) {
        annotations = new Map([...prevAnnotations, ...annotations]);
      }
      annotationsMap.set(originalError, annotations);
    }
    this[CauseReasonTypeId] = CauseReasonTypeId;
    this.annotations = annotations;
    this._tag = _tag;
  }
  annotate(annotations, options) {
    return annotateReasonMap(this, annotations.mapUnsafe, options);
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  [NodeInspectSymbol]() {
    return this.toString();
  }
}
var constEmptyAnnotations = /* @__PURE__ */ new Map;

class Fail extends ReasonBase {
  constructor(error, annotations = constEmptyAnnotations) {
    super("Fail", annotations, error);
    this.error = error;
  }
  toString() {
    return `Fail(${format(this.error)})`;
  }
  toJSON() {
    return {
      _tag: "Fail",
      error: this.error
    };
  }
  [symbol2](that) {
    return isFailReason(that) && equals(this.error, that.error) && equals(this.annotations, that.annotations);
  }
  [symbol]() {
    const error = hash(this.error);
    return combine(combine(hash(this.annotations), error), string(this._tag));
  }
}
var causeFromReasons = (reasons) => new CauseImpl(reasons);
var dedupeReasons = (self, that) => {
  const buckets = new Map;
  const out = [];
  for (const reason of self.concat(that)) {
    const hash2 = hash(reason);
    const bucket = buckets.get(hash2);
    if (bucket === undefined) {
      buckets.set(hash2, [reason]);
    } else if (bucket.some((previous) => equals(previous, reason))) {
      continue;
    } else {
      bucket.push(reason);
    }
    out.push(reason);
  }
  return out;
};
var causeCombine = /* @__PURE__ */ dual(2, (self, that) => {
  if (self.reasons.length === 0) {
    return that;
  } else if (that.reasons.length === 0) {
    return self;
  }
  const reasons = dedupeReasons(self.reasons, that.reasons);
  return reasons.length === self.reasons.length && reasons.every((reason, i) => reason === self.reasons[i]) ? self : new CauseImpl(reasons);
});
var causeAddInterrupts = (self, interrupts) => {
  const reasons = self.reasons.slice();
  for (const reason of interrupts.reasons) {
    if (isInterruptReason(reason) && !reasons.some((r) => isInterruptReason(r) && r.fiberId === reason.fiberId && r.annotations === reason.annotations)) {
      reasons.push(reason);
    }
  }
  return reasons.length === self.reasons.length ? self : new CauseImpl(reasons);
};
var causeEmpty = /* @__PURE__ */ new CauseImpl([]);
var causeFail = (error) => new CauseImpl([new Fail(error)]);

class Die extends ReasonBase {
  constructor(defect, annotations = constEmptyAnnotations) {
    super("Die", annotations, defect);
    this.defect = defect;
  }
  toString() {
    return `Die(${format(this.defect)})`;
  }
  toJSON() {
    return {
      _tag: "Die",
      defect: this.defect
    };
  }
  [symbol2](that) {
    return isDieReason(that) && equals(this.defect, that.defect) && equals(this.annotations, that.annotations);
  }
  [symbol]() {
    const defect = hash(this.defect);
    return combine(combine(hash(this.annotations), defect), string(this._tag));
  }
}
var causeDie = (defect) => new CauseImpl([new Die(defect)]);
var causeAnnotateMap = (self, annotations, options) => {
  if (annotations.size === 0)
    return self;
  return new CauseImpl(self.reasons.map((f) => annotateReasonMap(f, annotations, options)));
};
var isFailReason = (self) => self._tag === "Fail";
var isDieReason = (self) => self._tag === "Die";
var isInterruptReason = (self) => self._tag === "Interrupt";
function defaultEvaluate(_fiber) {
  return exitDie(`Effect.evaluate: Not implemented`);
}
var makePrimitiveProto = (options) => ({
  ...EffectProto,
  toJSON() {
    return {
      _id: "Effect",
      op: this[identifier],
      ...args in this ? {
        args: this[args]
      } : undefined
    };
  },
  [identifier]: options.op,
  [evaluate]: options[evaluate] ?? defaultEvaluate,
  [contA]: options[contA],
  [contE]: options[contE],
  [contAll]: options[contAll]
});
var makePrimitive = (options) => {
  const Proto = makePrimitiveProto(options);
  const PrimitiveImpl = function(value) {
    this[args] = value;
  };
  PrimitiveImpl.prototype = Proto;
  return function(value) {
    return new PrimitiveImpl(value);
  };
};
var makeExit = (options) => {
  const opHash = string(options.op);
  const Proto = {
    [ExitTypeId]: ExitTypeId,
    _tag: options.op,
    get [options.prop]() {
      return this[args];
    },
    ...EffectProto,
    [identifier]: options.op,
    [evaluate]: options[evaluate],
    toString() {
      return `${options.op}(${format(this[args])})`;
    },
    toJSON() {
      return {
        _id: "Exit",
        _tag: options.op,
        [options.prop]: this[args]
      };
    },
    [symbol2](that) {
      return isExit(that) && that._tag === this._tag && equals(this[args], that[args]);
    },
    [symbol]() {
      return combine(opHash, hash(this[args]));
    }
  };
  const ExitPrimitive = function(value) {
    this[args] = value;
  };
  ExitPrimitive.prototype = Proto;
  return function(value) {
    return new ExitPrimitive(value);
  };
};
var exitSucceed = /* @__PURE__ */ makeExit({
  op: "Success",
  prop: "value",
  [evaluate](fiber) {
    const cont = fiber.getCont(contA);
    return cont ? cont[contA](this[args], fiber, this) : fiber.yieldWith(this);
  }
});
var StackTraceKey = "effect/Cause/StackTrace";
var InterruptorStackTrace = {
  key: "effect/Cause/InterruptorStackTrace"
};
var needsStackFrame = (cause) => {
  for (let i = 0;i < cause.reasons.length; i++) {
    if (!cause.reasons[i].annotations.has(StackTraceKey))
      return true;
  }
  return false;
};
var exitFailCause = /* @__PURE__ */ makeExit({
  op: "Failure",
  prop: "cause",
  [evaluate](fiber) {
    let cause = this[args];
    let annotated = false;
    if (fiber.cache.stackFrame && needsStackFrame(cause)) {
      cause = causeAnnotateMap(cause, new Map([[StackTraceKey, fiber.cache.stackFrame]]));
      annotated = true;
    }
    let cont = fiber.getCont(contE);
    const interruptedCause = fiber._interruptedCause;
    if (interruptedCause && fiber.interruptible) {
      let skippedHandler = false;
      while (cont && fiber.interruptible) {
        skippedHandler ||= identifier in cont;
        cont = fiber.getCont(contE);
      }
      if (skippedHandler) {
        cause = causeFromReasons(cause.reasons.filter((reason) => reason._tag !== "Fail"));
      }
      cause = causeAddInterrupts(cause, interruptedCause);
      annotated = true;
    }
    return cont ? cont[contE](cause, fiber, annotated ? undefined : this) : fiber.yieldWith(annotated ? exitFailCause(cause) : this);
  }
});
var exitFail = (e) => exitFailCause(causeFail(e));
var exitDie = (defect) => exitFailCause(causeDie(defect));
var withFiber = /* @__PURE__ */ makePrimitive({
  op: "WithFiber",
  [evaluate](fiber) {
    return this[args](fiber);
  }
});
var withFiberSucceed = /* @__PURE__ */ makePrimitive({
  op: "WithFiberSucceed",
  [evaluate](fiber) {
    const value = this[args](fiber);
    const cont = fiber.getCont(contA);
    return cont ? cont[contA](value, fiber) : fiber.yieldWith(exitSucceed(value));
  }
});
var YieldableError = /* @__PURE__ */ function() {

  class YieldableError extends globalThis.Error {
  }
  const proto = /* @__PURE__ */ makePrimitiveProto({
    op: "YieldableError",
    [evaluate]() {
      return exitFail(this);
    }
  });
  delete proto.toString;
  Object.assign(YieldableError.prototype, proto);
  return YieldableError;
}();
var Error2 = /* @__PURE__ */ function() {
  const plainArgsSymbol = /* @__PURE__ */ Symbol.for("effect/Data/Error/plainArgs");
  return class Base extends YieldableError {
    constructor(args) {
      super(args?.message, args?.cause ? {
        cause: args.cause
      } : undefined);
      if (args) {
        assignProperties(this, args);
        Object.defineProperty(this, plainArgsSymbol, {
          value: args,
          enumerable: false
        });
      }
    }
    toJSON() {
      return {
        ...this[plainArgsSymbol],
        ...this
      };
    }
  };
}();
var TaggedError = (tag) => {

  class Base extends Error2 {
    _tag = tag;
  }
  Base.prototype.name = tag;
  return Base;
};
var DoneTypeId = "~effect/Cause/Done";
var isDone = (u) => hasProperty(u, DoneTypeId);
var DoneVoid = {
  [DoneTypeId]: DoneTypeId,
  _tag: "Done",
  value: undefined
};
var Done = (value) => {
  if (value === undefined)
    return DoneVoid;
  return {
    [DoneTypeId]: DoneTypeId,
    _tag: "Done",
    value
  };
};
var doneVoid = /* @__PURE__ */ exitFail(DoneVoid);
var done = (value) => {
  if (value === undefined)
    return doneVoid;
  return exitFail(Done(value));
};

// node_modules/effect/dist/internal/option.js
var TypeId = "~effect/Option";
var CommonProto = {
  [TypeId]: {
    _A: (_) => _
  },
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  }
};
var SomeProto = /* @__PURE__ */ Object.defineProperty(/* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto), {
  _tag: "Some",
  _op: "Some",
  [symbol2](that) {
    return isOption(that) && isSome(that) && equals(this.value, that.value);
  },
  [symbol]() {
    return combine2(hash(this._tag))(hash(this.value));
  },
  toString() {
    return `some(${format(this.value)})`;
  },
  toJSON() {
    return {
      _id: "Option",
      _tag: this._tag,
      value: toJson(this.value)
    };
  }
}), "valueOrUndefined", {
  get() {
    return this.value;
  }
});
var NoneHash = /* @__PURE__ */ hash("None");
var NoneProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto), {
  _tag: "None",
  _op: "None",
  valueOrUndefined: undefined,
  [symbol2](that) {
    return isOption(that) && isNone(that);
  },
  [symbol]() {
    return NoneHash;
  },
  toString() {
    return `none()`;
  },
  toJSON() {
    return {
      _id: "Option",
      _tag: this._tag
    };
  }
});
var isOption = (input) => hasProperty2(input, TypeId);
var isNone = (fa) => fa._tag === "None";
var isSome = (fa) => fa._tag === "Some";
var none = /* @__PURE__ */ Object.create(NoneProto);
var SomeImpl = function(value) {
  this.value = value;
};
SomeImpl.prototype = SomeProto;
var some = (value) => new SomeImpl(value);

// node_modules/effect/dist/internal/result.js
var TypeId2 = "~effect/Result";
var CommonProto2 = {
  [TypeId2]: {
    _A: (_) => _,
    _E: (_) => _
  },
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  }
};
var SuccessProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto2), {
  _tag: "Success",
  _op: "Success",
  [symbol2](that) {
    return isResult(that) && isSuccess(that) && equals(this.success, that.success);
  },
  [symbol]() {
    return combine2(hash(this._tag))(hash(this.success));
  },
  toString() {
    return `success(${format(this.success)})`;
  },
  toJSON() {
    return {
      _id: "Result",
      _tag: this._tag,
      success: toJson(this.success)
    };
  }
});
var FailureProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto2), {
  _tag: "Failure",
  _op: "Failure",
  [symbol2](that) {
    return isResult(that) && isFailure(that) && equals(this.failure, that.failure);
  },
  [symbol]() {
    return combine2(hash(this._tag))(hash(this.failure));
  },
  toString() {
    return `failure(${format(this.failure)})`;
  },
  toJSON() {
    return {
      _id: "Result",
      _tag: this._tag,
      failure: toJson(this.failure)
    };
  }
});
var isResult = (input) => hasProperty2(input, TypeId2);
var isFailure = (result) => result._tag === "Failure";
var isSuccess = (result) => result._tag === "Success";
var FailureImpl = function(failure) {
  this.failure = failure;
};
FailureImpl.prototype = FailureProto;
var fail2 = (failure) => new FailureImpl(failure);
var SuccessImpl = function(success) {
  this.success = success;
};
SuccessImpl.prototype = SuccessProto;
var succeed = (success) => new SuccessImpl(success);

// node_modules/effect/dist/Order.js
function make(compare) {
  return (self, that) => self === that ? 0 : compare(self, that);
}
var Number2 = /* @__PURE__ */ make((self, that) => {
  if (globalThis.Number.isNaN(self) && globalThis.Number.isNaN(that))
    return 0;
  if (globalThis.Number.isNaN(self))
    return -1;
  if (globalThis.Number.isNaN(that))
    return 1;
  return self < that ? -1 : 1;
});
var mapInput = /* @__PURE__ */ dual(2, (self, f) => make((b1, b2) => self(f(b1), f(b2))));
var isGreaterThan = (O) => dual(2, (self, that) => O(self, that) === 1);

// node_modules/effect/dist/Option.js
var none2 = () => none;
var some2 = some;
var isNone2 = isNone;
var isSome2 = isSome;
var getOrElse = /* @__PURE__ */ dual(2, (self, onNone) => isNone2(self) ? onNone() : self.value);
var getOrUndefined = /* @__PURE__ */ getOrElse(constUndefined);
var toArray = (self) => isNone2(self) ? [] : [self.value];

// node_modules/effect/dist/Result.js
var succeed2 = succeed;
var fail3 = fail2;
var isFailure2 = isFailure;
var isSuccess2 = isSuccess;
var match = /* @__PURE__ */ dual(2, (self, {
  onFailure,
  onSuccess
}) => isFailure2(self) ? onFailure(self.failure) : onSuccess(self.success));

// node_modules/effect/dist/Iterable.js
var headUnsafe = (self) => {
  const iterator = self[Symbol.iterator]();
  const result = iterator.next();
  if (result.done)
    throw new Error("headUnsafe: empty iterable");
  return result.value;
};

// node_modules/effect/dist/Array.js
var Array2 = globalThis.Array;
var isArray = Array2.isArray;
var isArrayNonEmpty2 = isArrayNonEmpty;
var isReadonlyArrayNonEmpty = isArrayNonEmpty;
var empty = () => [];
var of = (a) => [a];
var map = /* @__PURE__ */ dual(2, (self, f) => self.map(f));

// node_modules/effect/dist/Effectable.js
var Prototype2 = (options) => makePrimitiveProto({
  op: options.label,
  [evaluate]: options.evaluate
});

// node_modules/effect/dist/internal/fiberCachedKeys.js
var SchedulerKey = "effect/Scheduler";
var MaxOpsBeforeYieldKey = "effect/Scheduler/MaxOpsBeforeYield";
var PreventSchedulerYieldKey = "effect/Scheduler/PreventSchedulerYield";
var TracerKey = "effect/Tracer";
var ParentSpanKey = "effect/Tracer/ParentSpan";
var TracerEnabledKey = "effect/References/TracerEnabled";
var CurrentStackFrameKey = "effect/References/CurrentStackFrame";
var CurrentLogLevelKey = "effect/References/CurrentLogLevel";
var MinimumLogLevelKey = "effect/References/MinimumLogLevel";
var FiberRuntimeMetricsKey = "effect/Metric/FiberRuntimeMetrics";
var SupervisorKey = "effect/Supervisor";
var defaultMaxOpsBeforeYield = 2048;
var defaultPreventSchedulerYield = false;
var defaultTracerEnabled = true;
var defaultCurrentLogLevel = "Info";
var defaultMinimumLogLevel = "Info";
var runtimeKeys = [SchedulerKey, TracerKey, TracerEnabledKey, ParentSpanKey, CurrentLogLevelKey, MinimumLogLevelKey, CurrentStackFrameKey, FiberRuntimeMetricsKey, SupervisorKey, MaxOpsBeforeYieldKey, PreventSchedulerYieldKey];
var fiberCachedKeys = /* @__PURE__ */ new Set(runtimeKeys);

// node_modules/effect/dist/Context.js
var ServiceTypeId = "~effect/Context/Service";
var Service = function() {
  function KeyClass() {}
  const self = KeyClass;
  Object.setPrototypeOf(self, ServiceProto);
  const init = (key, options) => {
    self.key = key;
    if (options?.defaultValue) {
      self[ReferenceTypeId] = ReferenceTypeId;
      self.defaultValue = options.defaultValue;
    }
    if (options?.make) {
      self.make = options.make;
    }
    if (options?.fiberCached) {
      fiberCachedKeys.add(key);
    }
    return self;
  };
  return arguments.length > 0 ? init(arguments[0], arguments[1]) : init;
};
var ServiceProto = /* @__PURE__ */ Object.assign({
  [ServiceTypeId]: ServiceTypeId
}, /* @__PURE__ */ Prototype2({
  label: "Service",
  evaluate(fiber) {
    return exitSucceed(get(fiber.context, this));
  }
}), {
  toJSON() {
    return {
      _id: "Service",
      key: this.key
    };
  },
  of(self) {
    return self;
  },
  context(self) {
    return make2(this, self);
  },
  use(f) {
    return withFiber((fiber) => f(get(fiber.context, this)));
  },
  useSync(f) {
    return withFiber((fiber) => exitSucceed(f(get(fiber.context, this))));
  }
});
var ReferenceTypeId = "~effect/Context/Reference";
var TypeId3 = "~effect/Context";
var FlattenAfterBaseHits = 8;
var makeFlat = (cacheRoot, base, maxDepth) => {
  const self = Object.create(Proto);
  self.cacheRoot = cacheRoot ?? {};
  self.base = base;
  self.depth = 0;
  self.maxDepth = maxDepth;
  return self;
};
var makeOverlay = (cacheRoot, base, overlay, depth, maxDepth) => {
  const self = Object.create(OverlayProto);
  self.cacheRoot = cacheRoot ?? {};
  self.base = base;
  self.overlay = overlay;
  self.depth = depth;
  self._flat = undefined;
  self.baseHits = 0;
  self.maxDepth = maxDepth;
  return self;
};
var applyOverlays = (map, overlay) => {
  if (!overlay)
    return;
  applyOverlays(map, overlay.parent);
  map.set(overlay.key, overlay.value);
};
var replaceOverlay = (overlay, key, value) => {
  let target = overlay;
  while (target !== undefined && target.key !== key)
    target = target.parent;
  if (target === undefined)
    return;
  const replaced = {
    key,
    value,
    parent: target.parent
  };
  let head;
  let tail;
  for (let node = overlay;node !== target; node = node.parent) {
    const copy = {
      key: node.key,
      value: node.value,
      parent: replaced
    };
    if (tail === undefined)
      head = copy;
    else
      tail.parent = copy;
    tail = copy;
  }
  return head ?? replaced;
};
var flatten = (self) => {
  if (self._flat)
    return self._flat;
  if (!self.overlay)
    return self._flat = self.base;
  const map = new Map(self.base);
  applyOverlays(map, self.overlay);
  return self._flat = map;
};
var copyMap = (self) => {
  const map = new Map(self._flat ?? self.base);
  if (!self._flat)
    applyOverlays(map, self.overlay);
  return map;
};
var notFound = /* @__PURE__ */ Symbol();
var lookup = (self, key) => {
  const impl = self;
  if (impl.overlay !== undefined)
    return overlayLookup(impl, key);
  const value = impl.base.get(key);
  return value === undefined && !impl.base.has(key) ? notFound : value;
};
var overlayLookup = (self, key) => {
  for (let overlay = self.overlay;overlay; overlay = overlay.parent) {
    if (overlay.key === key)
      return overlay.value;
  }
  const value = self.base.get(key);
  if (value === undefined && !self.base.has(key))
    return notFound;
  if (++self.baseHits >= self.base.size && self.baseHits >= FlattenAfterBaseHits) {
    self.base = self.mapUnsafe;
    self.overlay = undefined;
    self.depth = 0;
  }
  return value;
};
var makeUnsafe = (mapUnsafe, options) => {
  const maxDepth = options?.maxDepth;
  return makeFlat(undefined, mapUnsafe, Number.isInteger(maxDepth) && maxDepth >= 0 ? maxDepth : 8);
};
var Proto = {
  get mapUnsafe() {
    return this.base;
  },
  ...PipeInspectableProto,
  [TypeId3]: {
    _Services: identity2
  },
  toJSON() {
    return {
      _id: "Context",
      services: Array.from(this.mapUnsafe, ([key, value]) => ({
        key,
        value
      }))
    };
  },
  [symbol2](that) {
    if (!isContext(that))
      return false;
    const self = this.mapUnsafe;
    const other = that.mapUnsafe;
    if (self.size !== other.size)
      return false;
    for (const [key, value] of self) {
      if (!other.has(key) || !equals(value, other.get(key)))
        return false;
    }
    return true;
  },
  [symbol]() {
    return number(this.mapUnsafe.size);
  }
};
var OverlayProto = /* @__PURE__ */ Object.create(Proto, {
  mapUnsafe: {
    get() {
      return flatten(this);
    },
    enumerable: true,
    configurable: true
  }
});
var hasSameCache = (self, that) => self.cacheRoot === that.cacheRoot;
var isContext = (u) => hasProperty(u, TypeId3);
var isReference = (u) => !!u[ReferenceTypeId];
var empty2 = () => emptyContext2;
var emptyContext2 = /* @__PURE__ */ makeUnsafe(/* @__PURE__ */ new Map);
var make2 = (key, service) => makeUnsafe(new Map([[key.key, service]]));
var add = /* @__PURE__ */ dual(3, (self, key, service) => addUnsafe(self, key.key, service));
var addUnsafe = (self, key, service) => {
  const impl = self;
  const cacheRoot = fiberCachedKeys.has(key) ? undefined : impl.cacheRoot;
  const overlay = replaceOverlay(impl.overlay, key, service);
  if (overlay !== undefined) {
    return makeOverlay(cacheRoot, impl.base, overlay, impl.depth, impl.maxDepth);
  }
  if (impl.depth >= impl.maxDepth) {
    const map = copyMap(impl);
    map.set(key, service);
    return makeFlat(cacheRoot, map, impl.maxDepth);
  }
  return makeOverlay(cacheRoot, impl.base, {
    key,
    value: service,
    parent: impl.overlay
  }, impl.depth + 1, impl.maxDepth);
};
var getOrUndefinedUnsafe = (self, key) => {
  const value = lookup(self, key);
  return value === notFound ? undefined : value;
};
var getUnsafe = /* @__PURE__ */ dual(2, (self, service) => {
  const value = lookup(self, service.key);
  if (value === notFound) {
    if (isReference(service))
      return getDefaultValue(service);
    throw serviceNotFoundError(service);
  }
  return value;
});
var get = getUnsafe;
var defaultValueCacheKey = "~effect/Context/defaultValue";
var getDefaultValue = (ref) => {
  if (defaultValueCacheKey in ref) {
    return ref[defaultValueCacheKey];
  }
  return ref[defaultValueCacheKey] = ref.defaultValue();
};
var getReferenceUnsafe = (self, ref) => {
  const value = lookup(self, ref.key);
  return value === notFound ? getDefaultValue(ref) : value;
};
var ServiceNotFoundErrorTypeId = "~effect/Context/ServiceNotFoundError";
var serviceNotFoundError = (service) => {
  const error = Object.assign(new Error(`Service not found${service.key ? `: ${service.key}` : ""}`), {
    key: service.key
  });
  Object.defineProperty(error, ServiceNotFoundErrorTypeId, {
    value: ServiceNotFoundErrorTypeId
  });
  if (error.stack) {
    const lines = error.stack.split(`
`);
    lines.splice(1, 3);
    error.stack = lines.join(`
`);
  }
  return error;
};
var merge = /* @__PURE__ */ dual(2, (self, that) => {
  const impl = self;
  if (impl.overlay === undefined && impl.base.size === 0)
    return that;
  const right = that.mapUnsafe;
  if (right.size === 0)
    return self;
  let cacheRoot = isContext(impl.cacheRoot) ? undefined : impl.cacheRoot;
  right.forEach((_, key) => {
    if (fiberCachedKeys.has(key))
      cacheRoot = undefined;
  });
  if (right.size <= impl.maxDepth) {
    const entries = new Map;
    applyOverlays(entries, impl.overlay);
    right.forEach((value, key) => entries.set(key, value));
    let overlay;
    for (const [key, value] of entries) {
      if (entries.size > impl.maxDepth || impl.base.has(key)) {
        overlay = undefined;
        break;
      }
      overlay = {
        key,
        value,
        parent: overlay
      };
    }
    if (overlay)
      return makeOverlay(cacheRoot, impl.base, overlay, entries.size, impl.maxDepth);
  }
  const map = copyMap(impl);
  right.forEach((value, key) => map.set(key, value));
  return makeFlat(cacheRoot, map, impl.maxDepth);
});
var Reference = Service;

// node_modules/effect/dist/Duration.js
var TypeId4 = "~effect/Duration";
var bigint0 = /* @__PURE__ */ BigInt(0);
var bigint1 = /* @__PURE__ */ BigInt(1);
var bigint2 = /* @__PURE__ */ BigInt(2);
var bigint10 = /* @__PURE__ */ BigInt(10);
var bigint1e3 = /* @__PURE__ */ BigInt(1000);
var bigint1e6 = /* @__PURE__ */ BigInt(1e6);
var bigint1e9 = /* @__PURE__ */ BigInt(1e9);
var bigintNanosPerMinute = /* @__PURE__ */ BigInt(60000000000);
var bigintNanosPerHour = /* @__PURE__ */ BigInt(3600000000000);
var bigintNanosPerDay = /* @__PURE__ */ BigInt(86400000000000);
var bigintNanosPerWeek = /* @__PURE__ */ BigInt(604800000000000);
var roundTiesAwayFromZero = (input) => BigInt(Math.sign(input) * Math.round(Math.abs(input)));
var roundMillisToNanos = (millis) => Number.isInteger(millis) ? BigInt(millis) * bigint1e6 : roundTiesAwayFromZero(millis * 1e6);
var fromNanosNumber = (nanos) => make3(Number.isFinite(nanos) ? roundTiesAwayFromZero(nanos) : nanos);
var nanosToUnit = (nanos, divisor) => {
  const value = Number(nanos);
  if (Number.isFinite(value))
    return value / divisor;
  const scale = BigInt(divisor);
  return Number(nanos / scale) + Number(nanos % scale) / divisor;
};
var parseNanos = (input, scale) => {
  const decimalIndex = input.indexOf(".");
  if (decimalIndex === -1)
    return BigInt(input) * scale;
  const isNegative = input[0] === "-";
  const fractional = input.slice(decimalIndex + 1);
  const fractionalScale = bigint10 ** BigInt(fractional.length);
  const scaled = (BigInt(input.slice(isNegative ? 1 : 0, decimalIndex)) * fractionalScale + BigInt(fractional)) * scale;
  return divideTiesAwayFromZero(isNegative ? -scaled : scaled, fractionalScale);
};
var divideTiesAwayFromZero = (numerator, denominator) => {
  const absolute = numerator < bigint0 ? -numerator : numerator;
  const rounded = absolute / denominator + (absolute % denominator * bigint2 >= denominator ? bigint1 : bigint0);
  return numerator < bigint0 ? -rounded : rounded;
};
var fromMillisString = (input, scale) => {
  const millis = Number(input) * scale;
  if (!Number.isFinite(millis))
    return make3(millis);
  const nanos = parseNanos(input, BigInt(scale) * bigint1e6);
  return make3(Number.isInteger(millis) && BigInt(millis) * bigint1e6 === nanos ? millis : nanos);
};
var DURATION_REGEXP = /^(-?\d+(?:\.\d+)?)\s+(nanos?|micros?|millis?|seconds?|minutes?|hours?|days?|weeks?)$/;
var fromInputUnsafe = (input) => {
  switch (typeof input) {
    case "number":
      return millis(input);
    case "bigint":
      return nanos(input);
    case "string": {
      if (input === "Infinity") {
        return infinity;
      }
      if (input === "-Infinity") {
        return negativeInfinity;
      }
      const match = DURATION_REGEXP.exec(input);
      if (!match)
        break;
      const [_, valueStr, unit] = match;
      if (unit === "nano" || unit === "nanos") {
        return nanos(parseNanos(valueStr, bigint1));
      }
      if (unit === "micro" || unit === "micros") {
        return nanos(parseNanos(valueStr, bigint1e3));
      }
      switch (unit) {
        case "milli":
        case "millis":
          return fromMillisString(valueStr, 1);
        case "second":
        case "seconds":
          return fromMillisString(valueStr, 1000);
        case "minute":
        case "minutes":
          return fromMillisString(valueStr, 60000);
        case "hour":
        case "hours":
          return fromMillisString(valueStr, 3600000);
        case "day":
        case "days":
          return fromMillisString(valueStr, 86400000);
        case "week":
        case "weeks":
          return fromMillisString(valueStr, 604800000);
      }
      break;
    }
    case "object": {
      if (input === null)
        break;
      if (TypeId4 in input)
        return input;
      if (Array.isArray(input)) {
        if (input.length !== 2 || !input.every(isNumber)) {
          return invalid2(input);
        }
        if (Number.isNaN(input[0]) || Number.isNaN(input[1])) {
          return zero;
        }
        if (input[0] === -Infinity || input[1] === -Infinity) {
          return negativeInfinity;
        }
        if (input[0] === Infinity || input[1] === Infinity) {
          return infinity;
        }
        const nanos = input[0] * 1e9 + input[1];
        return Number.isFinite(nanos) && Number.isInteger(input[0]) && Number.isInteger(input[1]) ? make3(BigInt(input[0]) * bigint1e9 + BigInt(input[1])) : fromNanosNumber(nanos);
      }
      const obj = input;
      let millis = 0;
      if (obj.weeks)
        millis += obj.weeks * 604800000;
      if (obj.days)
        millis += obj.days * 86400000;
      if (obj.hours)
        millis += obj.hours * 3600000;
      if (obj.minutes)
        millis += obj.minutes * 60000;
      if (obj.seconds)
        millis += obj.seconds * 1000;
      if (obj.milliseconds)
        millis += obj.milliseconds;
      if (!obj.microseconds && !obj.nanoseconds) {
        if (!Number.isFinite(millis))
          return make3(millis);
        const exact = sumObjectNanos(obj);
        return exact === undefined || BigInt(millis) * bigint1e6 === exact ? make3(millis) : make3(exact);
      }
      const nanos = millis * 1e6 + (obj.microseconds ?? 0) * 1000 + (obj.nanoseconds ?? 0);
      const exact = Number.isFinite(nanos) ? sumObjectNanos(obj) : undefined;
      return exact === undefined ? fromNanosNumber(nanos) : make3(exact);
    }
  }
  return invalid2(input);
};
var isIntegerOrUnset = (n) => !n || Number.isInteger(n);
var sumObjectNanos = (obj) => {
  if (!isIntegerOrUnset(obj.weeks) || !isIntegerOrUnset(obj.days) || !isIntegerOrUnset(obj.hours) || !isIntegerOrUnset(obj.minutes) || !isIntegerOrUnset(obj.seconds) || !isIntegerOrUnset(obj.milliseconds) || !isIntegerOrUnset(obj.microseconds) || !isIntegerOrUnset(obj.nanoseconds))
    return;
  let nanos = bigint0;
  if (obj.weeks)
    nanos += BigInt(obj.weeks) * bigintNanosPerWeek;
  if (obj.days)
    nanos += BigInt(obj.days) * bigintNanosPerDay;
  if (obj.hours)
    nanos += BigInt(obj.hours) * bigintNanosPerHour;
  if (obj.minutes)
    nanos += BigInt(obj.minutes) * bigintNanosPerMinute;
  if (obj.seconds)
    nanos += BigInt(obj.seconds) * bigint1e9;
  if (obj.milliseconds)
    nanos += BigInt(obj.milliseconds) * bigint1e6;
  if (obj.microseconds)
    nanos += BigInt(obj.microseconds) * bigint1e3;
  if (obj.nanoseconds)
    nanos += BigInt(obj.nanoseconds);
  return nanos;
};
var invalid2 = (input) => {
  throw new Error(`Invalid Input: ${input}`);
};
var zeroDurationValue = {
  _tag: "Millis",
  millis: 0
};
var infinityDurationValue = {
  _tag: "Infinity"
};
var negativeInfinityDurationValue = {
  _tag: "NegativeInfinity"
};
var DurationProto = {
  [TypeId4]: TypeId4,
  [symbol]() {
    switch (this.value._tag) {
      case "Millis":
        return hash(roundMillisToNanos(this.value.millis));
      case "Nanos":
        return hash(this.value.nanos);
      default:
        return structure(this.value);
    }
  },
  [symbol2](that) {
    return isDuration(that) && equals2(this, that);
  },
  toString() {
    switch (this.value._tag) {
      case "Infinity":
        return "Infinity";
      case "NegativeInfinity":
        return "-Infinity";
      case "Nanos":
        return `${this.value.nanos} nanos`;
      case "Millis":
        return `${this.value.millis} millis`;
    }
  },
  toJSON() {
    switch (this.value._tag) {
      case "Millis":
        return {
          _id: "Duration",
          _tag: "Millis",
          millis: this.value.millis
        };
      case "Nanos":
        return {
          _id: "Duration",
          _tag: "Nanos",
          nanos: String(this.value.nanos)
        };
      case "Infinity":
        return {
          _id: "Duration",
          _tag: "Infinity"
        };
      case "NegativeInfinity":
        return {
          _id: "Duration",
          _tag: "NegativeInfinity"
        };
    }
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var make3 = (input) => {
  const duration = Object.create(DurationProto);
  if (typeof input === "number") {
    if (isNaN(input) || input === 0 || Object.is(input, -0)) {
      duration.value = zeroDurationValue;
    } else if (!Number.isFinite(input)) {
      duration.value = input > 0 ? infinityDurationValue : negativeInfinityDurationValue;
    } else if (!Number.isInteger(input)) {
      duration.value = {
        _tag: "Nanos",
        nanos: roundMillisToNanos(input)
      };
    } else {
      duration.value = {
        _tag: "Millis",
        millis: input
      };
    }
  } else if (input === bigint0) {
    duration.value = zeroDurationValue;
  } else {
    duration.value = {
      _tag: "Nanos",
      nanos: input
    };
  }
  return duration;
};
var isDuration = (u) => hasProperty2(u, TypeId4);
var zero = /* @__PURE__ */ make3(0);
var infinity = /* @__PURE__ */ make3(Infinity);
var negativeInfinity = /* @__PURE__ */ make3(-Infinity);
var nanos = (nanos) => make3(nanos);
var millis = (millis) => make3(millis);
var toMillis = (self) => match2(fromInputUnsafe(self), {
  onMillis: identity2,
  onNanos: (nanos) => nanosToUnit(nanos, 1e6),
  onInfinity: () => Infinity,
  onNegativeInfinity: () => -Infinity
});
var toNanosUnsafe = (input) => {
  const self = fromInputUnsafe(input);
  switch (self.value._tag) {
    case "Infinity":
    case "NegativeInfinity":
      throw new Error("Cannot convert infinite duration to nanos");
    case "Nanos":
      return self.value.nanos;
    case "Millis":
      return roundMillisToNanos(self.value.millis);
  }
};
var match2 = /* @__PURE__ */ dual(2, (self, options) => {
  switch (self.value._tag) {
    case "Millis":
      return options.onMillis(self.value.millis);
    case "Nanos":
      return options.onNanos(self.value.nanos);
    case "Infinity":
      return options.onInfinity();
    case "NegativeInfinity":
      return (options.onNegativeInfinity ?? options.onInfinity)();
  }
});
var matchPair = /* @__PURE__ */ dual(3, (self, that, options) => {
  if (self.value._tag === "Infinity" || self.value._tag === "NegativeInfinity" || that.value._tag === "Infinity" || that.value._tag === "NegativeInfinity")
    return options.onInfinity(self, that);
  if (self.value._tag === "Millis") {
    return that.value._tag === "Millis" ? options.onMillis(self.value.millis, that.value.millis) : options.onNanos(toNanosUnsafe(self), that.value.nanos);
  } else {
    return options.onNanos(self.value.nanos, toNanosUnsafe(that));
  }
});
var Equivalence = (self, that) => matchPair(self, that, {
  onMillis: (self, that) => self === that,
  onNanos: (self, that) => self === that,
  onInfinity: (self, that) => self.value._tag === that.value._tag
});
var equals2 = /* @__PURE__ */ dual(2, (self, that) => Equivalence(self, that));

// node_modules/effect/dist/Scheduler.js
var defaultScheduler;
var getDefaultScheduler = () => defaultScheduler ??= new MixedScheduler;
var setMicrotask = (f) => {
  let cancelled = false;
  Promise.resolve().then(() => {
    if (!cancelled)
      f();
  });
  return () => {
    cancelled = true;
  };
};
var postTask = (scheduler, f) => {
  let cancelled = false;
  scheduler.postTask(() => {
    if (cancelled)
      return;
    try {
      f();
    } catch (error) {
      setTimeout(() => {
        throw error;
      }, 0);
    }
  });
  return () => {
    cancelled = true;
  };
};
var channel;
var makeChannel = () => {
  const tasks = [];
  const {
    port1,
    port2
  } = new MessageChannel;
  port1.onmessage = () => tasks.shift()();
  return {
    postTask(task) {
      port2.postMessage(0);
      tasks.push(task);
    }
  };
};
var setTimer = typeof globalThis.setImmediate === "function" ? (f) => {
  const timer = globalThis.setImmediate(f);
  return () => globalThis.clearImmediate(timer);
} : (f) => {
  const scheduler = globalThis.scheduler;
  if (typeof scheduler?.postTask === "function")
    return postTask(scheduler, f);
  if ("onmessage" in globalThis && typeof MessageChannel === "function") {
    return postTask(channel ??= makeChannel(), f);
  }
  const timer = setTimeout(f, 0);
  return () => clearTimeout(timer);
};
var setImmediate = (f) => {
  try {
    return setTimer(f);
  } catch {
    return setMicrotask(f);
  }
};

class MixedScheduler {
  executionMode;
  setImmediate;
  constructor(executionMode = "async", setImmediateFn) {
    this.executionMode = executionMode;
    this.setImmediate = setImmediateFn ?? (executionMode === "sync" ? setMicrotask : setImmediate);
  }
  shouldYield(fiber) {
    return fiber.currentOpCount >= fiber.cache.maxOpsBeforeYield;
  }
  makeDispatcher() {
    return new MixedSchedulerDispatcher(this.setImmediate);
  }
}

class MixedSchedulerDispatcher {
  buckets = [];
  running = undefined;
  setImmediate;
  constructor(setImmediateFn) {
    this.setImmediate = setImmediateFn;
  }
  scheduleTask(task, priority) {
    const buckets = this.buckets;
    let index = 0;
    while (index < buckets.length && buckets[index][0] < priority)
      index++;
    if (index === buckets.length) {
      buckets.push([priority, [task]]);
    } else if (buckets[index][0] === priority) {
      buckets[index][1].push(task);
    } else {
      buckets.splice(index, 0, [priority, [task]]);
    }
    this.running ??= this.setImmediate(this.afterScheduled);
  }
  afterScheduled = () => {
    this.running = undefined;
    this.runTasks();
  };
  runTasks() {
    const buckets = this.buckets;
    this.buckets = [];
    for (let i = 0;i < buckets.length; i++) {
      const toRun = buckets[i][1];
      for (let j = 0;j < toRun.length; j++) {
        toRun[j]();
      }
    }
  }
  flush() {
    while (this.buckets.length > 0) {
      this.running?.();
      this.running = undefined;
      this.runTasks();
    }
  }
}

// node_modules/effect/dist/Data.js
var TaggedError2 = TaggedError;

// node_modules/effect/dist/encoding/EncodingError.js
var EncodingErrorTypeId = "~effect/encoding/EncodingError";

class EncodingError extends (/* @__PURE__ */ TaggedError2("EncodingError")) {
  [EncodingErrorTypeId] = EncodingErrorTypeId;
}

// node_modules/effect/dist/encoding/Hex.js
var random2 = (length) => {
  switch (length) {
    case 16:
      return random16();
    case 32:
      return random32();
    default: {
      let result = "";
      for (let i = length >>> 3;i > 0; i--) {
        result += random8();
      }
      return result;
    }
  }
};
var hexCharCodes = /* @__PURE__ */ Uint8Array.from("0123456789abcdef", (c) => c.charCodeAt(0));
var randomWord = () => Math.random() * 4294967296 >>> 0;
var random8 = () => {
  const a = randomWord();
  return String.fromCharCode(hexCharCodes[a >>> 28], hexCharCodes[a >>> 24 & 15], hexCharCodes[a >>> 20 & 15], hexCharCodes[a >>> 16 & 15], hexCharCodes[a >>> 12 & 15], hexCharCodes[a >>> 8 & 15], hexCharCodes[a >>> 4 & 15], hexCharCodes[a & 15]);
};
var random16 = () => {
  const a = randomWord();
  const b = randomWord();
  return String.fromCharCode(hexCharCodes[a >>> 28], hexCharCodes[a >>> 24 & 15], hexCharCodes[a >>> 20 & 15], hexCharCodes[a >>> 16 & 15], hexCharCodes[a >>> 12 & 15], hexCharCodes[a >>> 8 & 15], hexCharCodes[a >>> 4 & 15], hexCharCodes[a & 15], hexCharCodes[b >>> 28], hexCharCodes[b >>> 24 & 15], hexCharCodes[b >>> 20 & 15], hexCharCodes[b >>> 16 & 15], hexCharCodes[b >>> 12 & 15], hexCharCodes[b >>> 8 & 15], hexCharCodes[b >>> 4 & 15], hexCharCodes[b & 15]);
};
var random32 = () => {
  const a = randomWord();
  const b = randomWord();
  const c = randomWord();
  const d = randomWord();
  return String.fromCharCode(hexCharCodes[a >>> 28], hexCharCodes[a >>> 24 & 15], hexCharCodes[a >>> 20 & 15], hexCharCodes[a >>> 16 & 15], hexCharCodes[a >>> 12 & 15], hexCharCodes[a >>> 8 & 15], hexCharCodes[a >>> 4 & 15], hexCharCodes[a & 15], hexCharCodes[b >>> 28], hexCharCodes[b >>> 24 & 15], hexCharCodes[b >>> 20 & 15], hexCharCodes[b >>> 16 & 15], hexCharCodes[b >>> 12 & 15], hexCharCodes[b >>> 8 & 15], hexCharCodes[b >>> 4 & 15], hexCharCodes[b & 15], hexCharCodes[c >>> 28], hexCharCodes[c >>> 24 & 15], hexCharCodes[c >>> 20 & 15], hexCharCodes[c >>> 16 & 15], hexCharCodes[c >>> 12 & 15], hexCharCodes[c >>> 8 & 15], hexCharCodes[c >>> 4 & 15], hexCharCodes[c & 15], hexCharCodes[d >>> 28], hexCharCodes[d >>> 24 & 15], hexCharCodes[d >>> 20 & 15], hexCharCodes[d >>> 16 & 15], hexCharCodes[d >>> 12 & 15], hexCharCodes[d >>> 8 & 15], hexCharCodes[d >>> 4 & 15], hexCharCodes[d & 15]);
};

// node_modules/effect/dist/Tracer.js
var make4 = (options) => options;
var DisablePropagation = /* @__PURE__ */ Reference("effect/Tracer/DisablePropagation", {
  defaultValue: constFalse
});
var CurrentTraceLevel = /* @__PURE__ */ Reference("effect/Tracer/CurrentTraceLevel", {
  defaultValue: () => "Info"
});
var MinimumTraceLevel = /* @__PURE__ */ Reference("effect/Tracer/MinimumTraceLevel", {
  defaultValue: () => "All"
});
var nativeTracer = /* @__PURE__ */ make4({
  span: (options) => new NativeSpan(options)
});

class NativeSpan {
  _tag = "Span";
  sampled;
  name;
  parent;
  annotations;
  links;
  startTime;
  kind;
  status;
  _traceId = undefined;
  _spanId = undefined;
  _attributes = undefined;
  _events = undefined;
  constructor(options) {
    this.name = options.name;
    this.parent = options.parent;
    this.annotations = options.annotations;
    this.links = options.links;
    this.startTime = options.startTime;
    this.kind = options.kind;
    this.sampled = options.sampled;
    this.status = {
      _tag: "Started",
      startTime: options.startTime
    };
  }
  get traceId() {
    return this._traceId ??= getOrUndefined(this.parent)?.traceId ?? random2(32);
  }
  get spanId() {
    return this._spanId ??= random2(16);
  }
  get attributes() {
    return this._attributes ??= new Map;
  }
  get events() {
    return this._events ??= [];
  }
  end(endTime, exit) {
    if (this.status._tag === "Ended")
      return;
    this.status = {
      _tag: "Ended",
      endTime,
      exit,
      startTime: this.status.startTime
    };
  }
  attribute(key, value) {
    if (this.status._tag === "Ended")
      return;
    this.attributes.set(key, value);
  }
  event(name, startTime, attributes) {
    if (this.status._tag === "Ended")
      return;
    this.events.push([name, startTime, attributes ?? {}]);
  }
  addLinks(links) {
    if (this.status._tag === "Ended")
      return;
    this.links.push(...links);
  }
}

// node_modules/effect/dist/internal/references.js
var TracerTimingEnabled = /* @__PURE__ */ Reference("effect/References/TracerTimingEnabled", {
  defaultValue: constTrue
});
var TracerSpanAnnotations = /* @__PURE__ */ Reference("effect/References/TracerSpanAnnotations", {
  defaultValue: () => ({})
});
var TracerSpanLinks = /* @__PURE__ */ Reference("effect/References/TracerSpanLinks", {
  defaultValue: () => []
});
var CurrentLogAnnotations = /* @__PURE__ */ Reference("effect/References/CurrentLogAnnotations", {
  defaultValue: () => ({})
});
var UnhandledLogLevel = /* @__PURE__ */ Reference("effect/References/UnhandledLogLevel", {
  defaultValue: () => "Error"
});
var CurrentLogSpans = /* @__PURE__ */ Reference("effect/References/CurrentLogSpans", {
  defaultValue: () => []
});

// node_modules/effect/dist/internal/effect.js
class Interrupt extends ReasonBase {
  constructor(fiberId, annotations = constEmptyAnnotations) {
    super("Interrupt", annotations, "Interrupted");
    this.fiberId = fiberId;
  }
  toString() {
    return `Interrupt(${this.fiberId})`;
  }
  toJSON() {
    return {
      _tag: "Interrupt",
      fiberId: this.fiberId
    };
  }
  [symbol2](that) {
    return isInterruptReason(that) && this.fiberId === that.fiberId && this.annotations === that.annotations;
  }
  [symbol]() {
    return string(`${this._tag}:${this.fiberId}`);
  }
}
var causeInterrupt = (fiberId) => new CauseImpl([new Interrupt(fiberId)]);
var hasFails = (self) => self.reasons.some(isFailReason);
var findError = (self) => {
  for (let i = 0;i < self.reasons.length; i++) {
    const reason = self.reasons[i];
    if (reason._tag === "Fail") {
      return succeed2(reason.error);
    }
  }
  return fail3(self);
};
var hasDies = (self) => self.reasons.some(isDieReason);
var causeElectDefects = (self) => hasDies(self) && hasFails(self) ? causeFromReasons(self.reasons.map((reason) => reason._tag === "Fail" && !isDone(reason.error) ? new Die(reason.error, reason.annotations) : reason)) : self;
var findRecoverableError = (self) => hasDies(self) ? fail3(causeElectDefects(self)) : findError(self);
var hasInterrupts = (self) => self.reasons.some(isInterruptReason);
var hasInterruptsOnly = (self) => self.reasons.length > 0 && self.reasons.every(isInterruptReason);
var causeMap = /* @__PURE__ */ dual(2, (self, f) => {
  let hasFail = false;
  const failures = self.reasons.map((failure) => {
    if (isFailReason(failure)) {
      hasFail = true;
      return new Fail(f(failure.error), failure.annotations);
    }
    return failure;
  });
  return hasFail ? causeFromReasons(failures) : self;
});
var causeSquash = (self) => {
  let die;
  for (const reason of self.reasons) {
    if (reason._tag === "Fail")
      return reason.error;
    if (reason._tag === "Die")
      die ??= reason;
  }
  if (die !== undefined)
    return die.defect;
  if (self.reasons.length > 0)
    return new globalThis.Error("All fibers interrupted without error");
  return new globalThis.Error("Empty cause");
};
var causePrettyErrors = (self, options) => {
  const errors = [];
  const interrupts = [];
  if (self.reasons.length === 0)
    return errors;
  const prevStackLimit = getStackTraceLimit();
  if (prevStackLimit !== 0)
    setStackTraceLimit(1);
  try {
    for (const failure of self.reasons) {
      if (failure._tag === "Interrupt") {
        interrupts.push(failure);
        continue;
      }
      errors.push(causePrettyError(failure._tag === "Die" ? failure.defect : failure.error, failure.annotations, options));
    }
    if (errors.length === 0) {
      const cause = new Error("The fiber was interrupted by:");
      cause.name = "InterruptCause";
      cause.stack = interruptCauseStack(cause, interrupts);
      const error = new globalThis.Error("All fibers interrupted without error", {
        cause
      });
      error.name = "InterruptError";
      error.stack = `${error.name}: ${error.message}`;
      errors.push(causePrettyError(error, interrupts[0].annotations, options));
    }
  } finally {
    if (prevStackLimit !== 0)
      setStackTraceLimit(prevStackLimit);
  }
  return errors;
};
var causePrettyError = (original, annotations, options, seen = new Set) => {
  const kind = typeof original;
  let error;
  if (original && kind === "object") {
    seen.add(original);
    const cause = original.cause;
    error = new globalThis.Error(causePrettyMessage(original), {
      cause: cause !== undefined && !seen.has(cause) ? causePrettyError(cause, undefined, undefined, seen) : undefined
    });
    if (typeof original.name === "string") {
      error.name = original.name;
    }
    if (typeof original.stack === "string") {
      error.stack = cleanErrorStack(original.stack, error, annotations);
    } else {
      const stack = `${error.name}: ${error.message}`;
      error.stack = annotations ? addStackAnnotations(stack, annotations) : stack;
    }
    if (options?.includeCauseInStack) {
      error.stack = renderPrettyError(error);
    }
    for (const key of Object.keys(original)) {
      if (!(key in error)) {
        error[key] = original[key];
      }
    }
  } else {
    error = new globalThis.Error(!original ? `Unknown error: ${original}` : kind === "string" ? original : formatJson(original));
    const stack = `${error.name}: ${error.message}`;
    error.stack = annotations ? addStackAnnotations(stack, annotations) : stack;
  }
  return error;
};
var causePrettyMessage = (u) => {
  if (typeof u.message === "string") {
    return u.message;
  } else if (typeof u.toString === "function" && u.toString !== Object.prototype.toString && u.toString !== Array.prototype.toString) {
    try {
      return u.toString();
    } catch {}
  }
  return formatJson(u);
};
var locationRegExp = /\((.*)\)/g;
var cleanErrorStack = (stack, error, annotations) => {
  const message = `${error.name}: ${error.message}`;
  const lines = (stack.startsWith(message) ? stack.slice(message.length) : stack).split(`
`);
  const out = [message];
  for (let i = 1;i < lines.length; i++) {
    if (/Generator\.next|~effect\/(?:Effect|Utils)/.test(lines[i])) {
      break;
    }
    out.push(lines[i]);
  }
  return annotations ? addStackAnnotations(out.join(`
`), annotations) : out.join(`
`);
};
var addStackAnnotations = (stack, annotations) => {
  const frame = annotations?.get(StackTraceKey);
  if (frame) {
    stack = `${stack}
${currentStackTrace(frame)}`;
  }
  return stack;
};
var interruptCauseStack = (error, interrupts) => {
  const out = [`${error.name}: ${error.message}`];
  for (const current of interrupts) {
    const fiberId = current.fiberId !== undefined ? `#${current.fiberId}` : "unknown";
    const frame = current.annotations.get(InterruptorStackTrace.key);
    out.push(`    at fiber (${fiberId})`);
    if (frame)
      out.push(currentStackTrace(frame));
  }
  return out.join(`
`);
};
var currentStackTrace = (frame) => {
  const out = [];
  let current = frame;
  let i = 0;
  while (current && i < 10) {
    const stack = current.stack();
    if (stack) {
      const locationMatchAll = stack.matchAll(locationRegExp);
      let match = false;
      for (const [, location] of locationMatchAll) {
        match = true;
        out.push(`    at ${current.name} (${location})`);
      }
      if (!match) {
        out.push(`    at ${current.name} (${stack.replace(/^at /, "")})`);
      }
    } else {
      out.push(`    at ${current.name}`);
    }
    current = current.parent;
    i++;
  }
  return out.join(`
`);
};
var causePretty = (cause) => causePrettyErrors(cause).map(renderPrettyError).join(`
`);
var renderPrettyError = (e) => e.cause ? `${e.stack} {
${renderErrorCause(e.cause, "  ")}
}` : e.stack;
var renderErrorCause = (cause, prefix) => {
  const lines = cause.stack.split(`
`);
  let stack = `${prefix}[cause]: ${lines[0]}`;
  for (let i = 1, len = lines.length;i < len; i++) {
    stack += `
${prefix}${lines[i]}`;
  }
  if (cause.cause) {
    stack += ` {
${renderErrorCause(cause.cause, `${prefix}  `)}
${prefix}}`;
  }
  return stack;
};
var FiberTypeId = "~effect/Fiber";
var fiberVariance = {
  _A: identity2,
  _E: identity2
};
var nextFiberId = 0;
var AsyncResource = /* @__PURE__ */ (() => {
  try {
    return globalThis.process?.getBuiltinModule?.("node:async_hooks")?.AsyncResource;
  } catch {
    return;
  }
})();
var captureAsyncContext = () => AsyncResource === undefined ? undefined : new AsyncResource("effect/Fiber");
var getCurrentFiber = () => globalThis[currentFiberTypeId];

class FiberImpl {
  constructor(context, interruptible = true, parent) {
    this.setContext(context);
    this.id = ++nextFiberId;
    this.currentOpCount = 0;
    this.interruptible = interruptible;
    this._stack = [];
    this._observers = undefined;
    this._exit = undefined;
    this._children = undefined;
    this._interruptedCause = undefined;
    this._yielded = undefined;
    this._autoYielded = false;
    this._running = false;
    this._deferredInterrupt = false;
    this._parent = undefined;
    this._asyncContext = undefined;
    this.cache.runtimeMetrics?.recordFiberStart(this.context);
    this.supervisor = this.cache.supervisor;
    this.supervisor?.onStart(this, parent);
  }
  get [FiberTypeId]() {
    return fiberVariance;
  }
  get currentDispatcher() {
    return this._dispatcher ??= this.cache.scheduler.makeDispatcher();
  }
  getRef(ref) {
    return getReferenceUnsafe(this.context, ref);
  }
  addObserver(cb) {
    if (this._exit) {
      cb(this._exit);
      return constVoid;
    }
    (this._observers ??= []).push(cb);
    return () => this.removeObserver(cb);
  }
  removeObserver(cb) {
    if (this._exit || this._observers === undefined)
      return;
    const index = this._observers.indexOf(cb);
    if (index >= 0) {
      this._observers.splice(index, 1);
    }
  }
  interruptUnsafe(fiberId, annotations) {
    if (this._exit) {
      return;
    }
    let cause = causeInterrupt(fiberId);
    if (this.cache.stackFrame) {
      cause = causeAnnotateMap(cause, new Map([[StackTraceKey, this.cache.stackFrame]]));
    }
    if (annotations) {
      cause = causeAnnotateMap(cause, annotations.mapUnsafe);
    }
    this._interruptedCause = this._interruptedCause ? causeAddInterrupts(this._interruptedCause, cause) : cause;
    if (this.interruptible) {
      if (this._running) {
        this._deferredInterrupt = true;
      } else {
        this.evaluate(failCause(this._interruptedCause));
      }
    }
  }
  pollUnsafe() {
    return this._exit;
  }
  evaluate(effect) {
    if (this._exit) {
      return;
    } else if (this._asyncContext !== undefined) {
      const asyncContext = this._asyncContext;
      this._asyncContext = undefined;
      let entered = false;
      try {
        return asyncContext.runInAsyncScope(() => {
          entered = true;
          return this.evaluate(effect);
        });
      } catch (error) {
        if (entered)
          throw error;
      } finally {
        asyncContext.emitDestroy();
      }
      return this.evaluate(effect);
    } else if (this._yielded !== undefined) {
      const yielded = this._yielded;
      this._yielded = undefined;
      yielded();
    }
    const exit = this.runLoop(effect);
    if (exit === Yield) {
      this._asyncContext = captureAsyncContext();
      return;
    }
    const interruptChildren = fiberMiddleware.interruptChildren && fiberMiddleware.interruptChildren(this, exit);
    if (interruptChildren !== undefined) {
      this.interruptible = false;
      return this.evaluate(interruptChildren);
    }
    this._exit = exit;
    this.cache.runtimeMetrics?.recordFiberEnd(this.context, exit);
    if (this._parent) {
      this._parent._children?.delete(this);
      this._parent = undefined;
    }
    this.supervisor?.onEnd(this, exit);
    if (this._observers !== undefined) {
      const observers = this._observers;
      this._observers = undefined;
      for (let i = 0;i < observers.length; i++) {
        observers[i](exit);
      }
    }
    this._children = undefined;
    this.context = empty2();
    const cache = this.cache;
    if (cache.span !== undefined || cache.stackFrame !== undefined) {
      this.cache = {
        ...cache,
        span: undefined,
        stackFrame: undefined
      };
    }
  }
  runLoop(effect) {
    const prevFiber = globalThis[currentFiberTypeId];
    globalThis[currentFiberTypeId] = this;
    const prevRunning = this._running;
    this._running = true;
    let yielding = false;
    let resuming = this._autoYielded;
    this._autoYielded = false;
    let current = effect;
    this.currentOpCount = resuming ? 1 : 0;
    try {
      while (true) {
        try {
          if (this._deferredInterrupt) {
            this._deferredInterrupt = false;
            current = failCause(this._interruptedCause);
          }
          this.currentOpCount++;
          const cache = this.cache;
          if (!resuming && !yielding && !cache.preventYield && cache.scheduler.shouldYield(this)) {
            yielding = true;
            current = this.yieldNow(current, 0, true);
          } else {
            resuming = false;
            current = cache.tracerContext ? cache.tracerContext(current, this) : current[evaluate](this);
          }
          if (current === Yield) {
            const yielded = this._yielded;
            if (ExitTypeId in yielded) {
              this._deferredInterrupt = false;
              this._yielded = undefined;
              return yielded;
            } else if (this._deferredInterrupt) {
              this._yielded = undefined;
              yielded();
              continue;
            }
            return Yield;
          }
        } catch (error) {
          if (!hasProperty(current, evaluate)) {
            this._stack.length = 0;
            return exitDie(`Fiber.runLoop: Not a valid effect: ${String(current)}`);
          }
          current = exitDie(error);
        }
      }
    } finally {
      this._running = prevRunning;
      globalThis[currentFiberTypeId] = prevFiber;
    }
  }
  getCont(symbol) {
    if (this._deferredInterrupt) {
      this._deferredInterrupt = false;
      return deferredInterruptCont;
    }
    while (true) {
      const op = this._stack.pop();
      if (!op)
        return;
      const all = op[contAll];
      if (all !== undefined) {
        const cont = all.call(op, this);
        if (cont) {
          cont[symbol] = cont;
          return cont;
        }
      }
      if (op[symbol])
        return op;
    }
  }
  succeedWith(value) {
    if ((++this.currentOpCount & maxInlineSteps - 1) === 0) {
      return exitSucceed(value);
    }
    const cont = this.getCont(contA);
    return cont ? cont[contA](value, this) : this.yieldWith(exitSucceed(value));
  }
  yieldWith(value) {
    this._yielded = value;
    return Yield;
  }
  yieldNow(effect, priority = 0, automatic = false, dispatcher = this.currentDispatcher) {
    let resumed = false;
    dispatcher.scheduleTask(() => {
      if (resumed)
        return;
      this._autoYielded = automatic;
      this.evaluate(effect);
    }, priority);
    return this.yieldWith(() => {
      resumed = true;
    });
  }
  children() {
    return this._children ??= new Set;
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  setContext(context) {
    const previous = this.context;
    this.context = context;
    if (previous !== undefined && hasSameCache(previous, context))
      return;
    const root = context.cacheRoot;
    const cache = root._fiberCache ??= deriveFiberContextCache(previous, context) ?? makeFiberContextCache(context);
    if (this.cache?.scheduler !== cache.scheduler) {
      this._dispatcher = undefined;
    }
    this.cache = cache;
  }
  get currentSpanLocal() {
    const span = this.cache.span;
    return span?._tag === "Span" ? span : undefined;
  }
}
var deriveFiberContextCache = (previous, context) => {
  const overlay = context.overlay;
  const cache = previous?.cacheRoot._fiberCache;
  if (cache === undefined || overlay === undefined || overlay.parent !== previous.overlay || context.base !== previous.base)
    return;
  if (overlay.key === ParentSpanKey)
    return {
      ...cache,
      span: overlay.value
    };
  if (overlay.key === CurrentStackFrameKey)
    return {
      ...cache,
      stackFrame: overlay.value
    };
};
var makeFiberContextCache = (context) => {
  const get = (key) => getOrUndefinedUnsafe(context, key);
  const currentTracer = get(TracerKey);
  return {
    scheduler: get(SchedulerKey) ?? getDefaultScheduler(),
    tracer: currentTracer,
    tracerContext: currentTracer?.["context"],
    tracerEnabled: get(TracerEnabledKey) ?? defaultTracerEnabled,
    span: get(ParentSpanKey),
    logLevel: get(CurrentLogLevelKey) ?? defaultCurrentLogLevel,
    minimumLogLevel: get(MinimumLogLevelKey) ?? defaultMinimumLogLevel,
    stackFrame: get(CurrentStackFrameKey),
    runtimeMetrics: get(FiberRuntimeMetricsKey),
    supervisor: get(SupervisorKey),
    maxOpsBeforeYield: get(MaxOpsBeforeYieldKey) ?? defaultMaxOpsBeforeYield,
    preventYield: get(PreventSchedulerYieldKey) ?? defaultPreventSchedulerYield
  };
};
var deferredInterruptCont = {
  [contA](_value, fiber) {
    return failCause(fiber._interruptedCause);
  },
  [contE](_cause, fiber) {
    return failCause(fiber._interruptedCause);
  }
};
var maxInlineSteps = 32;
var fiberMiddleware = {
  interruptChildren: undefined
};
var fiberStackAnnotations = (fiber) => {
  if (!fiber.cache.stackFrame)
    return;
  const annotations = new Map;
  annotations.set(InterruptorStackTrace.key, fiber.cache.stackFrame);
  return makeUnsafe(annotations);
};
var fiberInterruptChildren = (fiber, exit) => {
  if (fiber._children === undefined || fiber._children.size === 0) {
    return;
  }
  return flatMap(fiberInterruptAll(fiber._children), () => exit);
};
var fiberAwait = (self) => {
  const impl = self;
  if (impl._exit)
    return succeed3(impl._exit);
  return callbackNoSignal((resume) => {
    if (impl._exit)
      return resume(succeed3(impl._exit));
    return sync(self.addObserver((exit) => resume(succeed3(exit))));
  }, impl);
};
var fiberAwaitAll = (self) => suspend(() => {
  const fibers = Array.from(self);
  return callbackNoSignal((resume) => {
    const exits = [];
    let cancel = undefined;
    function loop() {
      while (exits.length < fibers.length) {
        const fiber = fibers[exits.length];
        if (fiber._exit) {
          exits.push(fiber._exit);
          continue;
        }
        cancel = fiber.addObserver((exit) => {
          exits.push(exit);
          loop();
        });
        return;
      }
      resume(succeed3(exits));
    }
    loop();
    return sync(() => cancel?.());
  }, fibers);
});
var fiberJoin = (self) => {
  const impl = self;
  if (impl._exit)
    return impl._exit;
  return callbackNoSignal((resume) => {
    if (impl._exit)
      return resume(impl._exit);
    return sync(self.addObserver(resume));
  }, impl);
};
var fiberInterrupt = (self) => withFiber((fiber) => fiberInterruptAs(self, fiber.id));
var fiberInterruptAs = /* @__PURE__ */ dual((args) => hasProperty(args[0], FiberTypeId), (self, fiberId, annotations) => withFiber((parent) => {
  let ann = fiberStackAnnotations(parent);
  ann = ann && annotations ? merge(ann, annotations) : ann ?? annotations;
  self.interruptUnsafe(fiberId, ann);
  return asVoid(fiberAwait(self));
}));
var fiberInterruptAll = (fibers) => withFiber((parent) => {
  const annotations = fiberStackAnnotations(parent);
  let fiberArr = empty();
  for (const fiber of fibers) {
    fiber.interruptUnsafe(parent.id, annotations);
    fiberArr.push(fiber);
  }
  return asVoid(fiberAwaitAll(fiberArr));
});
var succeed3 = exitSucceed;
var failCause = exitFailCause;
var fail4 = exitFail;
var sync = /* @__PURE__ */ makePrimitive({
  op: "Sync",
  [evaluate](fiber) {
    const thunk = this[args];
    const value = thunk();
    const cont = fiber.getCont(contA);
    return cont ? cont[contA](value, fiber) : fiber.yieldWith(exitSucceed(value));
  }
});
var suspend = /* @__PURE__ */ makePrimitive({
  op: "Suspend",
  [evaluate](_fiber) {
    const thunk = this[args];
    return thunk();
  }
});
var fromResult = /* @__PURE__ */ match({
  onFailure: fail4,
  onSuccess: succeed3
});
var yieldNowWith = /* @__PURE__ */ makePrimitive({
  op: "Yield",
  [evaluate](fiber) {
    return fiber.yieldNow(exitVoid, this[args] ?? 0);
  }
});
var yieldNow = /* @__PURE__ */ yieldNowWith(0);
var succeedNone = /* @__PURE__ */ succeed3(/* @__PURE__ */ none2());
var failCauseSync = (evaluate) => suspend(() => failCause(evaluate()));
var die = (defect) => exitDie(defect);
var void_ = /* @__PURE__ */ succeed3(undefined);
var try_ = (options) => {
  const evaluate = typeof options === "function" ? options : options.try;
  const catcher = typeof options === "function" ? (cause) => new UnknownError(cause, "An error occurred in Effect.try") : options.catch;
  return suspend(() => {
    try {
      return succeed3(evaluate());
    } catch (err) {
      return fail4(catcher(err));
    }
  });
};
var promise = (evaluate) => callbackOptions(function(resume, signal) {
  evaluate(signal).then((a) => resume(succeed3(a)), (e) => resume(die(e)));
}, evaluate.length !== 0);
var tryPromise = (options) => {
  const f = typeof options === "function" ? options : options.try;
  const catcher = typeof options === "function" ? (cause) => new UnknownError(cause, "An error occurred in Effect.tryPromise") : options.catch;
  return callbackOptions(function(resume, signal) {
    const failWithCatch = (cause) => suspend(() => {
      try {
        return fail4(internalCall(() => catcher(cause)));
      } catch (err) {
        return die(err);
      }
    });
    try {
      f(signal).then((a) => resume(succeed3(a)), (e) => resume(failWithCatch(e)));
    } catch (err) {
      resume(failWithCatch(err));
    }
  }, f.length !== 0);
};
var callbackOptions = /* @__PURE__ */ function() {
  const Proto = /* @__PURE__ */ makePrimitiveProto({
    op: "Async",
    [evaluate](fiber) {
      let resumed = false;
      let yielded = false;
      const controller = this.withSignal ? new AbortController : undefined;
      const onCancel = this.register.call(fiber.cache.scheduler, (effect) => {
        if (resumed)
          return;
        resumed = true;
        if (yielded) {
          fiber.evaluate(effect);
        } else {
          yielded = effect;
        }
      }, controller?.signal);
      if (yielded !== false)
        return yielded;
      yielded = true;
      fiber.supervisor?.onBlock(fiber, this.blockedOn);
      fiber.yieldWith(() => {
        resumed = true;
        fiber.supervisor?.onUnblock(fiber);
      });
      const cancel = controller === undefined ? onCancel : suspend(() => {
        controller.abort();
        return onCancel ?? exitVoid;
      });
      if (cancel !== undefined)
        fiber._stack.push(asyncFinalizer(cancel));
      return Yield;
    }
  });
  const AsyncImpl = function(register, withSignal, blockedOn) {
    this.register = register;
    this.withSignal = withSignal;
    this.blockedOn = blockedOn;
  };
  AsyncImpl.prototype = Proto;
  return function(register, withSignal, blockedOn) {
    return new AsyncImpl(register, withSignal, blockedOn);
  };
}();
var asyncFinalizer = /* @__PURE__ */ makePrimitive({
  op: "AsyncFinalizer",
  [contAll](fiber) {
    if (fiber.interruptible) {
      fiber.interruptible = false;
      fiber._stack.push(setInterruptibleTrue);
    }
  },
  [contE](cause, _fiber) {
    return hasInterrupts(cause) ? new ContImpl(combineFinalizerCause(exitFailCause(cause), this[args]), returnPayload, failCause(cause)) : failCause(cause);
  }
});
var callback = (register, options) => callbackOptions(register, register.length >= 2, options?.blockedOn);
var callbackNoSignal = (register, blockedOn) => callbackOptions(register, false, blockedOn);
var never = /* @__PURE__ */ (() => {
  const self = /* @__PURE__ */ callback(constVoid);
  self.blockedOn = self;
  return self;
})();
var gen = (...args) => {
  if (args.length === 1) {
    const body = args[0];
    return suspend(() => fromIteratorUnsafe(body()));
  }
  const [options, body] = args;
  return suspend(() => fromIteratorUnsafe(body.call(options.self)));
};
var fnBody = (bodyOrOptions, pipeables) => typeof bodyOrOptions === "function" ? bodyOrOptions : pipeables.shift().bind(bodyOrOptions.self);
var fnUntraced = (bodyOrOptions, ...pipeables) => {
  const body = fnBody(bodyOrOptions, pipeables);
  const fn = pipeables.length === 0 ? function() {
    return suspend(() => fromIteratorUnsafe(body.apply(this, arguments)));
  } : function(...args) {
    let effect = suspend(() => fromIteratorUnsafe(body.apply(this, args)));
    for (let i = 0;i < pipeables.length; i++) {
      effect = pipeables[i](effect, ...args);
    }
    return effect;
  };
  return defineFunctionLength(body.length, fn);
};
var defineFunctionLength = (length, fn) => Object.defineProperty(fn, "length", {
  value: length,
  configurable: true
});
var fnUntracedEager = (bodyOrOptions, ...pipeables) => {
  const body = fnBody(bodyOrOptions, pipeables);
  return defineFunctionLength(body.length, pipeables.length === 0 ? function() {
    return fromIteratorEagerUnsafe(() => body.apply(this, arguments));
  } : function(...args) {
    let effect = fromIteratorEagerUnsafe(() => body.apply(this, args));
    for (const pipeable of pipeables) {
      effect = pipeable(effect, ...args);
    }
    return effect;
  });
};
var fromIteratorEagerUnsafe = (evaluate) => {
  try {
    const iterator = evaluate();
    let value = undefined;
    while (true) {
      const state = iterator.next(value);
      if (state.done) {
        return succeed3(state.value);
      }
      const primitive = state.value;
      if (primitive && primitive._tag === "Success") {
        value = primitive.value;
        continue;
      } else if (primitive && primitive._tag === "Failure") {
        return state.value;
      } else {
        let isFirstExecution = true;
        return suspend(() => {
          if (isFirstExecution) {
            isFirstExecution = false;
            return flatMap(state.value, (value) => fromIteratorUnsafe(iterator, value));
          } else {
            return suspend(() => fromIteratorUnsafe(evaluate()));
          }
        });
      }
    }
  } catch (error) {
    return die(error);
  }
};
var fromIteratorUnsafe = /* @__PURE__ */ function() {
  const Proto = /* @__PURE__ */ makePrimitiveProto({
    op: "Iterator",
    [contA](value, fiber) {
      const iter = this.iterator;
      while (true) {
        const state = iter.next(value);
        if (state.done)
          return fiber.succeedWith(state.value);
        if (!effectIsExit(state.value)) {
          fiber._stack.push(this);
          return state.value;
        } else if (state.value._tag === "Failure") {
          return state.value;
        }
        value = state.value.value;
      }
    },
    [evaluate](fiber) {
      return this[contA](this.initial, fiber);
    }
  });
  const IteratorImpl = function(iterator, initial) {
    this.iterator = iterator;
    this.initial = initial;
  };
  IteratorImpl.prototype = Proto;
  return function(iterator, initial) {
    return new IteratorImpl(iterator, initial);
  };
}();
var as = /* @__PURE__ */ dual(2, (self, value) => new ContImpl(self, returnPayload, succeed3(value)));
var evaluateCont = function(fiber) {
  fiber._stack.push(this);
  return this[args];
};
var OnSuccessProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnSuccess",
  [evaluate]: evaluateCont
});
var ContImpl = function(self, cont, payload) {
  this[args] = self;
  this[contA] = cont;
  this.payload = payload;
};
ContImpl.prototype = OnSuccessProto;
var returnPayload = function() {
  return this.payload;
};
var succeedPayload = function(_value, fiber) {
  return fiber.succeedWith(this.payload);
};
var continuationMarksStack = /* @__PURE__ */ (() => {
  const limit = /* @__PURE__ */ getStackTraceLimit();
  if (limit === 0)
    return false;
  const marker = "~effect/Effect/stackProbe";
  const probe = {
    [marker]: function stackProbe() {
      return new Error;
    }
  };
  setStackTraceLimit(1);
  const error = /* @__PURE__ */ probe[marker]();
  setStackTraceLimit(limit);
  return error.stack?.includes("[as " + marker + "]") === true;
})();
var mapCont = function(value, fiber) {
  const f = this.payload;
  return fiber.succeedWith(continuationMarksStack ? f(value) : internalCall(() => f(value)));
};
var andThenCont = function(value) {
  const f = this.payload;
  return f(value);
};
var tapCont = function(value) {
  const f = this.payload;
  return new ContImpl(f(value), succeedPayload, value);
};
var tapEffectCont = function(value) {
  return new ContImpl(this.payload, succeedPayload, value);
};
var asSome = (self) => map2(self, some2);
var andThen = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, isEffect(f) ? returnPayload : andThenCont, f));
var tap = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, isEffect(f) ? tapEffectCont : tapCont, f));
var asVoid = (self) => new ContImpl(self, returnPayload, exitVoid);
var raceAllFirst = (all, options) => withFiber((parent) => {
  const fibers = new Set;
  onExitUnsafe(parent, () => fibers.size === 0 ? undefined : fiberInterruptAll(fibers));
  return callbackNoSignal((resume) => {
    let done = false;
    let i = 0;
    for (const effect of all) {
      if (done)
        break;
      const index = i++;
      const fiber = new FiberImpl(parent.context);
      fibers.add(fiber);
      fiber.addObserver((exit) => {
        fibers.delete(fiber);
        const isWinner = !done;
        done = true;
        resume(exit);
        if (isWinner) {
          interruptRaceLosers(fibers, parent);
          options?.onWinner?.({
            fiber,
            index,
            parentFiber: parent
          });
        }
      });
      if (done)
        fiber.interruptUnsafe(parent.id, fiberStackAnnotations(parent));
      else
        fiber.evaluate(effect);
      if (done)
        break;
    }
  }, fibers);
});
var interruptRaceLosers = (fibers, parent) => {
  const annotations = fiberStackAnnotations(parent);
  for (const fiber of fibers) {
    fiber.interruptUnsafe(parent.id, annotations);
  }
};
var raceFirst = /* @__PURE__ */ dual((args) => isEffect(args[1]), (self, that, options) => raceAllFirst([self, that], options));
var flatMap = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, andThenCont, f));
var effectIsExit = (effect) => effect[ExitTypeId] !== undefined;
var flatMapEager = /* @__PURE__ */ dual(2, (self, f) => {
  if (effectIsExit(self)) {
    return self._tag === "Success" ? f(self.value) : self;
  }
  return flatMap(self, f);
});
var flatten2 = (self) => flatMap(self, identity2);
var map2 = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, mapCont, f));
var mapEager = /* @__PURE__ */ dual(2, (self, f) => effectIsExit(self) ? exitMap(self, f) : map2(self, f));
var mapErrorEager = /* @__PURE__ */ dual(2, (self, f) => effectIsExit(self) ? exitMapError(self, f) : mapError(self, f));
var exitInterrupt = (fiberId) => exitFailCause(causeInterrupt(fiberId));
var exitIsSuccess = (self) => self._tag === "Success";
var exitIsFailure = (self) => self._tag === "Failure";
var exitFilterCause = (self) => self._tag === "Failure" ? succeed2(self.cause) : fail3(self);
var exitVoid = /* @__PURE__ */ exitSucceed(undefined);
var exitMap = /* @__PURE__ */ dual(2, (self, f) => self._tag === "Success" ? exitSucceed(f(self.value)) : self);
var exitMapError = /* @__PURE__ */ dual(2, (self, f) => {
  if (self._tag === "Success")
    return self;
  return exitFailCause(causeMap(self.cause, f));
});
var exitZipRight = /* @__PURE__ */ dual(2, (self, that) => exitIsSuccess(self) ? that : self);
var exitAsVoidAll = (exits) => {
  const failures = [];
  for (const exit of exits) {
    if (exit._tag === "Failure") {
      failures.push(...exit.cause.reasons);
    }
  }
  return failures.length === 0 ? exitVoid : exitFailCause(causeFromReasons(failures));
};
var updateContext = /* @__PURE__ */ dual(2, (self, f) => withFiber((fiber) => {
  const prevContext = fiber.context;
  const nextContext = f(prevContext);
  if (prevContext === nextContext)
    return self;
  fiber.setContext(nextContext);
  onExitUnsafe(fiber, () => {
    fiber.setContext(prevContext);
    return;
  });
  return self;
}));
var context = () => getContext;
var getContext = /* @__PURE__ */ withFiber((fiber) => succeed3(fiber.context));
var provideContext = /* @__PURE__ */ dual(2, (self, context) => {
  if (effectIsExit(self))
    return self;
  return updateContext(self, merge(context));
});
var forever = /* @__PURE__ */ dual((args) => isEffect(args[0]), (self, options) => whileLoop({
  while: constTrue,
  body: constant(options?.disableYield ? self : flatMap(self, (_) => yieldNow)),
  step: constVoid
}));
var catchCause = /* @__PURE__ */ dual(2, (self, f) => catchCauseUnary(self, f.length !== 1 ? (cause) => f(cause) : f));
var catchCauseUnary = (self, f) => new OnFailureImpl(self, f);
var OnFailureProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnFailure",
  [evaluate]: evaluateCont
});
var OnFailureImpl = function(self, f) {
  this[args] = self;
  this[contE] = f;
};
OnFailureImpl.prototype = OnFailureProto;
var catchCauseFilter = /* @__PURE__ */ dual(3, (self, filter, f) => catchCauseUnary(self, (cause) => {
  const eb = filter(cause);
  return isFailure2(eb) ? failCause(eb.failure) : f(eb.success, cause);
}));
var catch_ = /* @__PURE__ */ dual(2, (self, f) => catchCauseFilter(self, findRecoverableError, (e) => f(e)));
var mapError = /* @__PURE__ */ dual(2, (self, f) => catchCauseUnary(self, (cause) => failCause(causeMap(cause, f))));
var ignoreCauseLogger = (log) => log === "Unhandled" ? (...message) => withFiber((fiber) => {
  const level = fiber.getRef(UnhandledLogLevel);
  return level === undefined ? void_ : logWithLevel(level)(...message);
}) : logWithLevel(log === true ? undefined : log);
var ignore = /* @__PURE__ */ dual((args) => isEffect(args[0]), (self, options) => {
  if (!options?.log) {
    return matchEffect(self, {
      onFailure: (_) => void_,
      onSuccess: (_) => void_
    });
  }
  const logEffect = ignoreCauseLogger(options.log);
  return matchCauseEffect(self, {
    onFailure(cause) {
      const error = findRecoverableError(cause);
      return isFailure2(error) ? failCause(error.failure) : options.message === undefined ? logEffect(cause) : logEffect(options.message, cause);
    },
    onSuccess: (_) => void_
  });
});
var ignoreCause = /* @__PURE__ */ dual((args) => isEffect(args[0]), (self, options) => {
  if (!options?.log) {
    return matchCauseEffect(self, {
      onFailure: (_) => void_,
      onSuccess: (_) => void_
    });
  }
  const logEffect = ignoreCauseLogger(options.log);
  return matchCauseEffect(self, {
    onFailure: (cause) => options.message === undefined ? logEffect(cause) : logEffect(options.message, cause),
    onSuccess: (_) => void_
  });
});
var matchCauseEffect = /* @__PURE__ */ dual(2, (self, options) => new OnSuccessAndFailureImpl(self, options.onSuccess.length !== 1 ? (a) => options.onSuccess(a) : options.onSuccess, options.onFailure.length !== 1 ? (cause) => options.onFailure(cause) : options.onFailure));
var OnSuccessAndFailureProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnSuccessAndFailure",
  [evaluate]: evaluateCont
});
var OnSuccessAndFailureImpl = function(self, onSuccess, onFailure) {
  this[args] = self;
  this[contA] = onSuccess;
  this[contE] = onFailure;
};
OnSuccessAndFailureImpl.prototype = OnSuccessAndFailureProto;
var matchEffect = /* @__PURE__ */ dual(2, (self, options) => matchCauseEffect(self, {
  onFailure: (cause) => {
    const error = findRecoverableError(cause);
    return isFailure2(error) ? failCause(error.failure) : options.onFailure(error.success);
  },
  onSuccess: options.onSuccess
}));
var exit = (self) => effectIsExit(self) ? exitSucceed(self) : exitPrimitive(self);
var exitPrimitive = /* @__PURE__ */ makePrimitive({
  op: "Exit",
  [evaluate](fiber) {
    fiber._stack.push(this);
    return this[args];
  },
  [contA](value, fiber, exit) {
    return fiber.succeedWith(exit ?? exitSucceed(value));
  },
  [contE](cause, fiber, exit) {
    return fiber.succeedWith(exit ?? exitFailCause(cause));
  }
});
var delay = /* @__PURE__ */ dual(2, (self, duration) => andThen(sleep(duration), self));
var ScopeTypeId = "~effect/Scope";
var ScopeCloseableTypeId = "~effect/Scope/Closeable";
var scopeTag = /* @__PURE__ */ Service("effect/Scope");
var scopeClose = (self, exit_) => withFiber((fiber) => {
  fiberEnterUninterruptibleUnsafe(fiber);
  return scopeCloseUnsafe(self, exit_) ?? void_;
});
var scopeCloseUnsafe = (self, exit_) => {
  const state = self.state;
  if (state._tag === "Closed")
    return;
  self.state = {
    _tag: "Closed",
    exit: exit_
  };
  if (self.parent !== undefined) {
    scopeRemoveFinalizerUnsafe(self.parent, self);
  }
  if (state._tag === "Empty")
    return;
  if (state.finalizer !== undefined) {
    return runFinalizer(state.finalizer, exit_);
  }
  const finalizers = state.finalizers;
  if (finalizers.size === 1) {
    return runFinalizer(finalizers.values().next().value, exit_);
  }
  return scopeCloseFinalizers(self, finalizers, exit_);
};
var runFinalizer = (finalizer, exit_) => {
  try {
    return finalizer(exit_);
  } catch (defect) {
    return exitDie(defect);
  }
};
var combineFinalizerCause = (exit_, finalizer) => exitIsSuccess(exit_) ? finalizer : catchCauseUnary(finalizer, (cause) => failCause(causeElectDefects(causeCombine(exit_.cause, cause))));
var scopeCloseFinalizers = /* @__PURE__ */ fnUntraced(function* (self, finalizers, exit_) {
  let exits = [];
  const fibers = [];
  const arr = Array.from(finalizers);
  const parent = getCurrentFiber();
  for (let i = arr.length - 1;i >= 0; i--) {
    const [key, finalizer] = arr[i];
    if (self.strategy === "sequential") {
      exits.push(yield* exit(runFinalizer(finalizer, exit_)));
    } else if (key !== parent) {
      fibers.push(forkUnsafe(parent, runFinalizer(finalizer, exit_), true, true, "inherit"));
    }
  }
  if (fibers.length > 0) {
    exits = yield* fiberAwaitAll(fibers);
  }
  return yield* exitAsVoidAll(exits);
});
var scopeForkUnsafe = (scope, finalizerStrategy) => {
  const child = makeScope(finalizerStrategy, scope);
  if (scope.state._tag === "Closed") {
    child.state = scope.state;
    return child;
  }
  scopeAddFinalizerUnsafe(scope, child, (exit) => scopeClose(child, exit));
  return child;
};
var scopeAddFinalizerExit = (scope, finalizer) => {
  return suspend(() => {
    if (scope.state._tag === "Closed") {
      return finalizer(scope.state.exit);
    }
    scopeAddFinalizerUnsafe(scope, {}, finalizer);
    return void_;
  });
};
var scopeAddFinalizer = (scope, finalizer) => scopeAddFinalizerExit(scope, constant(finalizer));
var scopeAddFinalizerUnsafe = (scope, key, finalizer) => {
  if (scope.state._tag === "Empty") {
    scope.state = {
      _tag: "Open",
      finalizerKey: key,
      finalizer,
      finalizers: undefined
    };
  } else if (scope.state._tag === "Open") {
    const state = scope.state;
    if (state.finalizer !== undefined) {
      state.finalizers = new Map([[state.finalizerKey, state.finalizer]]);
      state.finalizerKey = undefined;
      state.finalizer = undefined;
      state.finalizers.set(key, finalizer);
    } else {
      state.finalizers.set(key, finalizer);
    }
  }
};
var scopeRemoveFinalizerUnsafe = (scope, key) => {
  if (scope.state._tag !== "Open")
    return;
  const state = scope.state;
  if (state.finalizerKey === key) {
    scope.state = constScopeEmpty;
  } else if (state.finalizers !== undefined) {
    state.finalizers.delete(key);
    if (state.finalizers.size === 0) {
      scope.state = constScopeEmpty;
    }
  }
};
var scopeMakeUnsafe = (finalizerStrategy) => makeScope(finalizerStrategy, undefined);
var makeScope = (finalizerStrategy = "sequential", parent) => ({
  [ScopeCloseableTypeId]: ScopeCloseableTypeId,
  [ScopeTypeId]: ScopeTypeId,
  strategy: finalizerStrategy,
  parent,
  state: constScopeEmpty
});
var constScopeEmpty = {
  _tag: "Empty"
};
var scope = scopeTag;
var OnExitImpl = /* @__PURE__ */ function() {
  const Proto = /* @__PURE__ */ makePrimitiveProto({
    op: "OnExit",
    [evaluate](fiber) {
      fiber._stack.push(this);
      return this.effect;
    },
    [contAll](fiber) {
      if (fiber.interruptible && this.interruptible !== true) {
        fiber._stack.push(setInterruptibleTrue);
        fiber.interruptible = false;
      }
    },
    [contA](value, _, exit) {
      exit ??= exitSucceed(value);
      let eff;
      try {
        eff = this.onExit(exit);
      } catch (defect) {
        eff = exitDie(defect);
      }
      return eff ? new ContImpl(eff, returnPayload, exit) : exit;
    },
    [contE](cause, _, exit) {
      exit ??= exitFailCause(cause);
      let eff;
      try {
        eff = this.onExit(exit);
      } catch (defect) {
        eff = exitDie(defect);
      }
      return eff ? new ContImpl(combineFinalizerCause(exit, eff), returnPayload, exit) : exit;
    }
  });
  const OnExitImpl = function(effect, onExit, interruptible) {
    this.effect = effect;
    this.onExit = onExit;
    this.interruptible = interruptible;
  };
  OnExitImpl.prototype = Proto;
  return OnExitImpl;
}();
var onExitPrimitive = (effect, onExit, interruptible) => new OnExitImpl(effect, onExit, interruptible);
var onExitUnsafe = (fiber, f) => {
  fiber._stack.push(new OnExitImpl(undefined, f, undefined));
};
var onExit = /* @__PURE__ */ dual(2, onExitPrimitive);
var onExitFilter = /* @__PURE__ */ dual(3, (self, filter, f) => onExit(self, (exit) => {
  const b = filter(exit);
  return isFailure2(b) ? void_ : f(b.success, exit);
}));
var onError = /* @__PURE__ */ dual(2, (self, f) => onExitFilter(self, exitFilterCause, f));
var acquireUseRelease = (acquire, use, release) => uninterruptibleMask((restore) => flatMap(acquire, (a) => onExitPrimitive(suspend(() => restore(use(a))), (exit) => release(a, exit), true)));
var uninterruptible = (self) => withFiber((fiber) => {
  if (!fiber.interruptible)
    return self;
  fiber.interruptible = false;
  fiber._stack.push(setInterruptibleTrue);
  return self;
});
var setInterruptible = /* @__PURE__ */ makePrimitive({
  op: "SetInterruptible",
  [contAll](fiber) {
    fiber.interruptible = this[args];
    if (fiber._interruptedCause && fiber.interruptible) {
      return () => failCause(fiber._interruptedCause);
    }
  }
});
var setInterruptibleTrue = /* @__PURE__ */ setInterruptible(true);
var setInterruptibleFalse = /* @__PURE__ */ setInterruptible(false);
var setFiberInterruptible = (fiber) => {
  fiber.interruptible = true;
  fiber._stack.push(setInterruptibleFalse);
  if (fiber._interruptedCause)
    return failCause(fiber._interruptedCause);
};
var fiberEnterUninterruptibleUnsafe = (fiber) => {
  const impl = fiber;
  if (!impl.interruptible)
    return;
  impl.interruptible = false;
  impl._stack.push(setInterruptibleTrue);
};
var interruptible = (self) => withFiber((fiber) => {
  if (fiber.interruptible)
    return self;
  return setFiberInterruptible(fiber) ?? self;
});
var uninterruptibleMask = (f) => withFiber((fiber) => {
  if (!fiber.interruptible)
    return f(identity2);
  fiber.interruptible = false;
  fiber._stack.push(setInterruptibleTrue);
  return f(interruptible);
});
var whileLoop = /* @__PURE__ */ makePrimitive({
  op: "While",
  [contA](value, fiber) {
    this[args].step(value);
    if (this[args].while()) {
      fiber._stack.push(this);
      return this[args].body();
    }
    return exitVoid;
  },
  [evaluate](fiber) {
    if (this[args].while()) {
      fiber._stack.push(this);
      return this[args].body();
    }
    return exitVoid;
  }
});
var arrayValues = Array.prototype[Symbol.iterator];
var resolveConcurrency = (concurrency) => concurrency === "unbounded" ? Number.POSITIVE_INFINITY : Math.max(1, concurrency ?? 1);
var iterateEager = () => (options) => {
  const onItem = options.onItem;
  const step = options.step;
  const resumeSequential = (state, items, index, end, effect) => flatMap(exit(effect), (itemExit) => step(state, items[index], itemExit, index) ?? runSequential(state, items, index + 1, end) ?? void_);
  const runSequential = (state, items, index = 0, end = items.length) => {
    for (;index < end; index++) {
      const item = items[index];
      const effect = onItem(state, item, index);
      if (!effectIsExit(effect)) {
        return resumeSequential(state, items, index, end, effect);
      }
      const terminal = step(state, item, effect, index);
      if (terminal)
        return terminal._tag === "Failure" ? terminal : undefined;
    }
  };
  return runSequential;
};
var iterateConcurrentImpl = (options) => {
  const onItem = options.onItem;
  const step = options.step;
  return (state, items, opts) => {
    let index = 0;
    const end = opts.end ?? items.length;
    const concurrency = opts.concurrency;
    let done = false;
    let parentFiber;
    let fibers;
    let resume;
    let terminal;
    let effect;
    const failDefect = (error) => {
      const defect = exitDie(error);
      terminal = defect;
      done = true;
      return fibers && fibers.size > 0 ? flatMap(uninterruptible(fiberInterruptAll(Array.from(fibers))), () => terminal ?? defect) : defect;
    };
    const go = () => {
      let paused = false;
      for (;!terminal && index < end; index++) {
        const item = items[index];
        const eff = effect ?? onItem(state, item, index);
        if (effectIsExit(eff)) {
          terminal = step(state, item, eff, index);
          if (terminal)
            break;
        } else if (!parentFiber) {
          fibers = new Set;
          return callbackNoSignal((cb) => {
            parentFiber = getCurrentFiber();
            effect = eff;
            resume = cb;
            let result;
            try {
              result = go();
            } catch (error) {
              return cb(failDefect(error));
            }
            if (result)
              return cb(result);
            return suspend(() => {
              terminal ??= exitVoid;
              return flatMap(fibers ? fiberInterruptAll(fibers) : void_, () => terminal?._tag === "Failure" ? terminal : void_);
            });
          }, fibers);
        } else {
          effect = undefined;
          const fiber = forkUnsafe(parentFiber, eff, true, true, "inherit");
          if (fiber._exit) {
            terminal = step(state, item, fiber._exit, index);
            if (terminal)
              break;
            continue;
          }
          fibers.add(fiber);
          const currentIndex = index;
          fiber.addObserver((exit) => {
            fibers.delete(fiber);
            try {
              if (terminal) {
                if (exit._tag === "Failure") {
                  const reasons = exit.cause.reasons.filter((reason) => reason._tag !== "Interrupt");
                  if (reasons.length > 0) {
                    const cause = causeFromReasons(reasons);
                    terminal = exitFailCause(terminal._tag === "Failure" ? causeElectDefects(causeCombine(terminal.cause, cause)) : cause);
                  }
                }
              } else {
                const result = step(state, item, exit, currentIndex);
                if (result) {
                  terminal = result;
                  go();
                }
              }
              if (paused) {
                const eff = go();
                if (eff)
                  resume(eff);
              } else if (done && fibers.size === 0) {
                resume(terminal ?? void_);
              }
            } catch (error) {
              resume(failDefect(error));
            }
          });
          if (fibers.size < concurrency)
            continue;
          paused = true;
          index++;
          return;
        }
      }
      done = true;
      if (terminal) {
        if (fibers && fibers.size > 0) {
          const annotations = fiberStackAnnotations(parentFiber);
          fibers.forEach((f) => f.interruptUnsafe(parentFiber.id, annotations));
          return;
        }
        if (resume || terminal._tag === "Failure") {
          return terminal;
        }
      } else if (resume) {
        if (!fibers) {
          return exitVoid;
        } else if (fibers.size === 0) {
          resume(void_);
        }
      }
    };
    return go();
  };
};
var iterateConcurrent = () => (options) => iterateConcurrentImpl(options);
var forkChild = /* @__PURE__ */ dual((args) => isEffect(args[0]), (self, options) => withFiberSucceed((fiber) => {
  interruptChildrenPatch();
  return forkUnsafe(fiber, self, options?.startImmediately, false, options?.uninterruptible ?? false);
}));
var forkUnsafe = (parent, effect, immediate = false, daemon = false, uninterruptible = false) => {
  const parentRuntime = parent;
  const interruptible = uninterruptible === "inherit" ? parentRuntime.interruptible : !uninterruptible;
  const child = new FiberImpl(parentRuntime.context, interruptible, parentRuntime);
  if (!daemon) {
    parentRuntime.children().add(child);
    child._parent = parentRuntime;
  }
  if (immediate) {
    child.evaluate(effect);
  } else {
    child._asyncContext = captureAsyncContext();
    child.yieldNow(effect, 0, false, parentRuntime.currentDispatcher);
  }
  return child;
};
var fiberScopeFinalizer = (fiber) => () => withFiber((current) => current === fiber ? void_ : fiberInterrupt(fiber));
var forkIn = /* @__PURE__ */ dual((args) => isEffect(args[0]), (self, scope, options) => withFiber((parent) => {
  const fiber = scope.state._tag === "Closed" ? new FiberImpl(parent.context, true, parent) : forkUnsafe(parent, self, options?.startImmediately, true, options?.uninterruptible);
  if (!fiber._exit) {
    if (scope.state._tag !== "Closed") {
      scopeAddFinalizerUnsafe(scope, fiber, fiberScopeFinalizer(fiber));
      fiber.addObserver(() => scopeRemoveFinalizerUnsafe(scope, fiber));
    } else {
      fiber.interruptUnsafe(parent.id, fiberStackAnnotations(parent));
    }
  }
  return succeed3(fiber);
}));
var runFiber = (context, effect, options) => {
  const fiber = new FiberImpl(context, options?.uninterruptible !== true);
  fiber.evaluate(effect);
  if (!fiber._exit) {
    const signal = options?.signal;
    if (signal) {
      if (signal.aborted) {
        fiber.interruptUnsafe();
      } else {
        const abort = () => fiber.interruptUnsafe();
        signal.addEventListener("abort", abort, {
          once: true
        });
        fiber.addObserver(() => signal.removeEventListener("abort", abort));
      }
    }
    options?.onFiberStart?.(fiber);
  }
  return fiber;
};
var runForkWith = (context) => (effect, options) => runFiber(options?.scheduler ? addUnsafe(context, SchedulerKey, options.scheduler) : context, effect, options);
var fiberRunIn = /* @__PURE__ */ dual(2, (self, scope) => {
  if (self._exit) {
    return self;
  } else if (scope.state._tag === "Closed") {
    self.interruptUnsafe(self.id);
    return self;
  }
  scopeRemoveFinalizerUnsafe(scope, self);
  scopeAddFinalizerUnsafe(scope, self, fiberScopeFinalizer(self));
  self.addObserver(() => scopeRemoveFinalizerUnsafe(scope, self));
  return self;
});
var runFork = (effect, options) => runFiber(options?.scheduler ? makeUnsafe(new Map([[SchedulerKey, options.scheduler]])) : empty2(), effect, options);
var runPromiseExitWith = (context) => {
  const runFork = runForkWith(context);
  return (effect, options) => {
    const fiber = runFork(effect, options);
    return new Promise((resolve) => {
      fiber.addObserver((exit) => resolve(exit));
    });
  };
};
var runPromiseWith = (context) => {
  const runPromiseExit = runPromiseExitWith(context);
  return (effect, options) => runPromiseExit(effect, options).then((exit) => {
    if (exit._tag === "Failure") {
      throw causeSquash(exit.cause);
    }
    return exit.value;
  });
};
var runPromise = /* @__PURE__ */ runPromiseWith(/* @__PURE__ */ empty2());
var runSyncExitWith = (context) => {
  const runFork = runForkWith(context);
  return (effect) => {
    if (effectIsExit(effect))
      return effect;
    const scheduler = new MixedScheduler("sync");
    const fiber = runFork(effect, {
      scheduler
    });
    fiber._dispatcher?.flush();
    return fiber._exit ?? exitDie(new AsyncFiberError(fiber));
  };
};
var runSyncExit = /* @__PURE__ */ runSyncExitWith(/* @__PURE__ */ empty2());
var succeedTrue = /* @__PURE__ */ succeed3(true);
var succeedFalse = /* @__PURE__ */ succeed3(false);
var LatchTypeId = "~effect/Latch";

class Latch {
  [LatchTypeId] = LatchTypeId;
  waiters = [];
  scheduled = undefined;
  _isOpen;
  constructor(isOpen) {
    this._isOpen = isOpen;
  }
  scheduleUnsafe(fiber) {
    if (this.waiters.length === 0) {
      return succeedTrue;
    }
    if (this.scheduled === undefined) {
      this.scheduled = this.waiters;
      fiber.currentDispatcher.scheduleTask(this.flushScheduled, 0);
    } else {
      for (let i = 0;i < this.waiters.length; i++) {
        this.scheduled.push(this.waiters[i]);
      }
    }
    this.waiters = [];
    return succeedTrue;
  }
  flushScheduled = () => {
    if (this.scheduled === undefined)
      return;
    const waiters = this.scheduled;
    this.scheduled = undefined;
    for (let i = 0;i < waiters.length; i++) {
      waiters[i](exitVoid);
    }
  };
  flushWaiters() {
    const waiters = this.waiters;
    this.waiters = [];
    this.flushScheduled();
    for (let i = 0;i < waiters.length; i++) {
      waiters[i](exitVoid);
    }
  }
  open = /* @__PURE__ */ withFiber((fiber) => {
    if (this._isOpen)
      return succeedFalse;
    this._isOpen = true;
    return this.scheduleUnsafe(fiber);
  });
  release = /* @__PURE__ */ withFiber((fiber) => this._isOpen ? succeedFalse : this.scheduleUnsafe(fiber));
  openUnsafe() {
    if (this._isOpen)
      return false;
    this._isOpen = true;
    this.flushWaiters();
    return true;
  }
  await = /* @__PURE__ */ callbackNoSignal((resume) => {
    if (this._isOpen) {
      return resume(void_);
    }
    this.waiters.push(resume);
    return sync(() => {
      let index = this.waiters.indexOf(resume);
      if (index !== -1) {
        this.waiters.splice(index, 1);
      } else if (this.scheduled !== undefined) {
        index = this.scheduled.indexOf(resume);
        if (index !== -1) {
          this.scheduled.splice(index, 1);
        }
      }
    });
  }, this);
  closeUnsafe() {
    if (!this._isOpen)
      return false;
    this._isOpen = false;
    return true;
  }
  close = /* @__PURE__ */ sync(() => this.closeUnsafe());
  whenOpen = (self) => flatMap(this.await, () => self);
  isOpen() {
    return this._isOpen;
  }
}
var makeLatchUnsafe = (open) => new Latch(open ?? false);
var makeLatch = (open) => sync(() => makeLatchUnsafe(open));
var bigint02 = /* @__PURE__ */ BigInt(0);
var NoopSpanProto = {
  _tag: "Span",
  spanId: "noop",
  traceId: "noop",
  sampled: false,
  status: {
    _tag: "Ended",
    startTime: bigint02,
    endTime: bigint02,
    exit: exitVoid
  },
  attributes: /* @__PURE__ */ new Map,
  links: [],
  kind: "internal",
  attribute() {},
  event() {},
  end() {},
  addLinks() {}
};
var noopSpan = (options) => Object.assign(Object.create(NoopSpanProto), options);
var filterDisablePropagation = (span) => {
  if (!span)
    return none2();
  return get(span.annotations, DisablePropagation) ? span._tag === "Span" ? filterDisablePropagation(getOrUndefined(span.parent)) : none2() : some2(span);
};
var makeSpanUnsafe = (fiber, name, options) => {
  const disablePropagation = !fiber.cache.tracerEnabled || options?.annotations && get(options.annotations, DisablePropagation);
  const parent = options?.parent !== undefined ? some2(options.parent) : options?.root ? none2() : filterDisablePropagation(fiber.cache.span);
  let span;
  if (disablePropagation) {
    span = noopSpan({
      name,
      parent,
      annotations: add(options?.annotations ?? empty2(), DisablePropagation, true)
    });
  } else {
    const tracer = fiber.cache.tracer ?? nativeTracer;
    const clock = fiber.getRef(ClockRef);
    const timingEnabled = fiber.getRef(TracerTimingEnabled);
    const annotationsFromEnv = fiber.getRef(TracerSpanAnnotations);
    const linksFromEnv = fiber.getRef(TracerSpanLinks);
    const level = options?.level ?? fiber.getRef(CurrentTraceLevel);
    const links = options?.links !== undefined ? [...linksFromEnv, ...options.links] : linksFromEnv.length === 0 ? [] : linksFromEnv.slice();
    span = tracer.span({
      name,
      parent,
      annotations: options?.annotations ?? empty2(),
      links,
      startTime: timingEnabled ? clock.currentTimeNanosUnsafe() : bigint02,
      kind: options?.kind ?? "internal",
      root: options?.root ?? false,
      sampled: options?.sampled ?? (isSome2(parent) && parent.value.sampled === false ? false : !isLogLevelGreaterThan(fiber.getRef(MinimumTraceLevel), level))
    });
    for (const key in annotationsFromEnv) {
      span.attribute(key, annotationsFromEnv[key]);
    }
    if (options?.attributes !== undefined) {
      for (const key in options.attributes) {
        span.attribute(key, options.attributes[key]);
      }
    }
  }
  return span;
};
var endSpanUnsafe = (span, exit, clock, timingEnabled) => {
  if (span.status._tag === "Ended")
    return;
  span.end(timingEnabled ? clock.currentTimeNanosUnsafe() : bigint02, exit);
};
var ClockRef = /* @__PURE__ */ Reference("effect/Clock", {
  defaultValue: () => new ClockImpl
});
var MAX_TIMER_MILLIS = 2 ** 31 - 1;

class ClockImpl {
  currentTimeMillisUnsafe() {
    return Date.now();
  }
  currentTimeMillis = /* @__PURE__ */ sync(() => this.currentTimeMillisUnsafe());
  currentTimeNanosUnsafe() {
    return wallTimeNanos();
  }
  currentTimeNanos = /* @__PURE__ */ sync(() => this.currentTimeNanosUnsafe());
  monotonicTimeNanosUnsafe() {
    return monotonicNowNanos();
  }
  monotonicTimeNanos = /* @__PURE__ */ sync(() => this.monotonicTimeNanosUnsafe());
  sleep(duration) {
    return this.sleepMillis(toMillis(duration));
  }
  sleepMillis(millis) {
    if (millis <= 0)
      return yieldNow;
    else if (!Number.isFinite(millis))
      return never;
    return callbackNoSignal((resume) => {
      const continuation = millis > MAX_TIMER_MILLIS ? this.sleepMillis(millis - MAX_TIMER_MILLIS) : void_;
      const handle = setTimeout(() => resume(continuation), Math.min(millis, MAX_TIMER_MILLIS));
      return sync(() => clearTimeout(handle));
    });
  }
}
var nanosPerMilli = /* @__PURE__ */ BigInt(1e6);
var monotonicNowNanos = /* @__PURE__ */ function() {
  const processHrtime = globalThis.process?.hrtime;
  if (typeof processHrtime?.bigint === "function") {
    return () => processHrtime.bigint();
  }
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return () => BigInt(Math.round(performance.now() * 1e6));
  }
  let previous = /* @__PURE__ */ BigInt(0);
  return () => {
    const current = BigInt(Date.now()) * nanosPerMilli;
    if (current > previous) {
      previous = current;
    }
    return previous;
  };
}();
var wallTimeNanos = /* @__PURE__ */ function() {
  const reanchorThresholdNanos = /* @__PURE__ */ BigInt(1e9);
  let origin;
  return () => {
    const monotonic = monotonicNowNanos();
    const wall = BigInt(Date.now()) * nanosPerMilli;
    if (origin === undefined) {
      origin = wall - monotonic;
    } else {
      const projected = origin + monotonic;
      const skew = wall > projected ? wall - projected : projected - wall;
      if (skew > reanchorThresholdNanos) {
        origin = wall - monotonic;
      }
    }
    return origin + monotonic;
  };
}();
var clockWith = (f) => withFiber((fiber) => f(fiber.getRef(ClockRef)));
var sleep = (duration) => clockWith((clock) => clock.sleep(fromInputUnsafe(duration)));
var AsyncFiberErrorTypeId = "~effect/Cause/AsyncFiberError";
class AsyncFiberError extends (/* @__PURE__ */ TaggedError("AsyncFiberError")) {
  [AsyncFiberErrorTypeId] = AsyncFiberErrorTypeId;
  constructor(fiber) {
    super({
      message: "An asynchronous Effect was executed with Effect.runSync",
      fiber
    });
  }
}
var UnknownErrorTypeId = "~effect/Cause/UnknownError";
class UnknownError extends (/* @__PURE__ */ TaggedError("UnknownError")) {
  [UnknownErrorTypeId] = UnknownErrorTypeId;
  constructor(cause, message) {
    super({
      message,
      cause
    });
  }
}
var ConsoleRef = /* @__PURE__ */ Reference("effect/Console", {
  defaultValue: () => globalThis.console
});
var logLevelToOrder = (level) => {
  switch (level) {
    case "All":
      return Number.MIN_SAFE_INTEGER;
    case "Fatal":
      return 50000;
    case "Error":
      return 40000;
    case "Warn":
      return 30000;
    case "Info":
      return 20000;
    case "Debug":
      return 1e4;
    case "Trace":
      return 0;
    case "None":
      return Number.MAX_SAFE_INTEGER;
  }
};
var LogLevelOrder = /* @__PURE__ */ mapInput(Number2, logLevelToOrder);
var isLogLevelGreaterThan = /* @__PURE__ */ isGreaterThan(LogLevelOrder);
var CurrentLoggers = /* @__PURE__ */ Reference("effect/Logger/CurrentLoggers", {
  defaultValue: () => new Set([defaultLogger, tracerLogger])
});
var LogToStderr = /* @__PURE__ */ Reference("effect/Logger/LogToStderr", {
  defaultValue: constFalse
});
var LoggerTypeId = "~effect/Logger";
var LoggerProto = {
  [LoggerTypeId]: {
    _Message: identity2,
    _Output: identity2
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var loggerMake = (log) => {
  const self = Object.create(LoggerProto);
  self.log = log;
  return self;
};
var formatLabel = (key) => key.replace(/[\s="]/g, "_");
var formatLogSpan = (self, now) => {
  const label = formatLabel(self[0]);
  return `${label}=${now - self[1]}ms`;
};
var logWithLevel = (level) => (...message) => {
  let cause = undefined;
  for (let i = 0, len = message.length;i < len; i++) {
    const msg = message[i];
    if (isCause(msg)) {
      if (cause) {
        message.splice(i, 1);
      } else {
        message = message.slice(0, i).concat(message.slice(i + 1));
      }
      cause = cause ? causeFromReasons(cause.reasons.concat(msg.reasons)) : msg;
      i--;
    }
  }
  if (cause === undefined) {
    cause = causeEmpty;
  }
  return withFiber((fiber) => {
    const logLevel = level ?? fiber.cache.logLevel;
    if (isLogLevelGreaterThan(fiber.cache.minimumLogLevel, logLevel)) {
      return void_;
    }
    const clock = fiber.getRef(ClockRef);
    const loggers = fiber.getRef(CurrentLoggers);
    if (loggers.size > 0) {
      const date = new Date(clock.currentTimeMillisUnsafe());
      for (const logger of loggers) {
        logger.log({
          cause,
          fiber,
          date,
          logLevel,
          message
        });
      }
    }
    return void_;
  });
};
var colors = {
  bold: "1",
  red: "31",
  green: "32",
  yellow: "33",
  blue: "34",
  cyan: "36",
  white: "37",
  gray: "90",
  black: "30",
  bgBrightRed: "101"
};
var logLevelColors = {
  None: [],
  All: [],
  Trace: [colors.gray],
  Debug: [colors.blue],
  Info: [colors.green],
  Warn: [colors.yellow],
  Error: [colors.red],
  Fatal: [colors.bgBrightRed, colors.black]
};
var defaultDateFormat = (date) => `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}:${date.getSeconds().toString().padStart(2, "0")}.${date.getMilliseconds().toString().padStart(3, "0")}`;
var defaultLogger = /* @__PURE__ */ loggerMake(({
  cause,
  date,
  fiber,
  logLevel,
  message
}) => {
  const message_ = Array.isArray(message) ? message.slice() : [message];
  if (cause.reasons.length > 0) {
    message_.push(causePretty(cause));
  }
  const now = date.getTime();
  const spans = fiber.getRef(CurrentLogSpans);
  let spanString = "";
  for (const span of spans) {
    spanString += ` ${formatLogSpan(span, now)}`;
  }
  const annotations = fiber.getRef(CurrentLogAnnotations);
  if (Object.keys(annotations).length > 0) {
    message_.push(annotations);
  }
  const console2 = fiber.getRef(ConsoleRef);
  const log = fiber.getRef(LogToStderr) ? console2.error : console2.log;
  log(`[${defaultDateFormat(date)}] ${logLevel.toUpperCase()} (#${fiber.id})${spanString}:`, ...message_);
});
var tracerLogger = /* @__PURE__ */ loggerMake(({
  cause,
  fiber,
  logLevel,
  message
}) => {
  const clock = fiber.getRef(ClockRef);
  const annotations = fiber.getRef(CurrentLogAnnotations);
  const span = fiber.cache.span;
  if (span === undefined || span._tag === "ExternalSpan" || span.status._tag === "Ended")
    return;
  const attributes = {};
  for (const [key, value] of Object.entries(annotations)) {
    assignProperty(attributes, key, value);
  }
  attributes["effect.fiberId"] = fiber.id;
  attributes["effect.logLevel"] = logLevel.toUpperCase();
  if (cause.reasons.length > 0) {
    attributes["effect.cause"] = causePretty(cause);
  }
  span.event(toStringUnknown(Array.isArray(message) && message.length === 1 ? message[0] : message), clock.currentTimeNanosUnsafe(), attributes);
});
function interruptChildrenPatch() {
  fiberMiddleware.interruptChildren ??= fiberInterruptChildren;
}

// node_modules/effect/dist/Cause.js
var isFailReason2 = isFailReason;
var fromReasons = causeFromReasons;
var die2 = causeDie;
var hasInterruptsOnly2 = hasInterruptsOnly;
var map3 = causeMap;
var squash = causeSquash;
var isDone2 = isDone;
var done2 = done;

// node_modules/effect/dist/Exit.js
var succeed4 = exitSucceed;
var failCause2 = exitFailCause;
var fail5 = exitFail;
var interrupt = exitInterrupt;
var void_2 = exitVoid;
var isSuccess3 = exitIsSuccess;
var isFailure3 = exitIsFailure;
var asVoidAll = exitAsVoidAll;

// node_modules/effect/dist/Scope.js
var makeUnsafe2 = scopeMakeUnsafe;
var addFinalizerExit = scopeAddFinalizerExit;
var addFinalizer = scopeAddFinalizer;
var forkUnsafe2 = scopeForkUnsafe;
var close = scopeClose;

// node_modules/effect/dist/String.js
var String2 = globalThis.String;
var loneSurrogate = /[\uD800-\uDFFF]/u;
var isWellFormed = (self) => self.isWellFormed?.() ?? !loneSurrogate.test(self);

// node_modules/effect/dist/Pull.js
var catchDone = /* @__PURE__ */ dual(2, (effect, f) => catchCauseFilter(effect, filterDoneLeftover, (l) => f(l)));
var isDoneCause = (cause) => cause.reasons.some(isDoneFailure);
var isDoneFailure = (failure) => failure._tag === "Fail" && isDone2(failure.error);
var filterDone = (cause) => {
  let done;
  let hasFailure = false;
  for (const reason of cause.reasons) {
    if (isDoneFailure(reason)) {
      done ??= reason.error;
    } else if (reason._tag !== "Interrupt") {
      hasFailure = true;
    }
  }
  if (done === undefined)
    return fail3(cause);
  return hasFailure ? fail3(fromReasons(cause.reasons.filter((reason) => !isDoneFailure(reason)))) : succeed2(done);
};
var filterDoneLeftover = (cause) => {
  const done = filterDone(cause);
  return isFailure2(done) ? done : succeed2(done.success.value);
};
var doneExitFromCause = (cause) => {
  const halt = filterDone(cause);
  return !isFailure2(halt) ? succeed4(halt.success.value) : failCause2(halt.failure);
};

// node_modules/effect/dist/Effect.js
var promise2 = promise;
var tryPromise2 = tryPromise;
var succeed5 = succeed3;
var suspend2 = suspend;
var sync2 = sync;
var void_3 = void_;
var callback2 = callback;
var never2 = never;
var gen2 = gen;
var fail6 = fail4;
var failCause3 = failCause;
var failCauseSync2 = failCauseSync;
var die3 = die;
var try_2 = try_;
var yieldNow2 = yieldNow;
var fromResult2 = fromResult;
var flatMap2 = flatMap;
var flatten3 = flatten2;
var andThen2 = andThen;
var tap2 = tap;
var exit2 = exit;
var map4 = map2;
var as2 = as;
var asVoid2 = asVoid;
var catch_2 = catch_;
var catchCause2 = catchCause;
var mapError2 = mapError;
var ignore2 = ignore;
var ignoreCause2 = ignoreCause;
var delay2 = delay;
var raceFirst2 = raceFirst;
var matchCauseEffect2 = matchCauseEffect;
var context2 = context;
var provideContext2 = provideContext;
var acquireUseRelease2 = acquireUseRelease;
var onError2 = onError;
var onExitPrimitive2 = onExitPrimitive;
var onExit2 = onExit;
var forever2 = forever;
var forkChild2 = forkChild;
var forkIn2 = forkIn;
var runFork2 = runFork;
var runForkWith2 = runForkWith;
var runPromise2 = runPromise;
var runSyncExit2 = runSyncExit;
var fnUntraced2 = fnUntraced;
var mapEager2 = mapEager;
var mapErrorEager2 = mapErrorEager;
var flatMapEager2 = flatMapEager;
var fnUntracedEager2 = fnUntracedEager;

// node_modules/effect/dist/internal/base64.js
var decodeNative = (str, decodedLength, options) => {
  if (str.length < 128)
    return;
  const NativeUint8Array = Uint8Array;
  if (typeof NativeUint8Array.fromBase64 !== "function") {
    const Buffer2 = getBuffer();
    if (Buffer2 === undefined)
      return;
    const encoding = options?.alphabet ?? "base64";
    const bytes = new Uint8Array(decodedLength);
    const buffer = Buffer2.from(bytes.buffer);
    const canonical = options !== undefined && str.endsWith("=") ? str.slice(0, str.indexOf("=")) : str;
    return buffer.write(str, encoding) === decodedLength && buffer.toString(encoding) === canonical ? bytes : null;
  }
  try {
    const bytes = NativeUint8Array.fromBase64(str, options);
    return bytes.length === decodedLength ? bytes : null;
  } catch {
    return null;
  }
};
var typedArrayPrototype = /* @__PURE__ */ Object.getPrototypeOf(Uint8Array.prototype);
var typedArrayBuffer = Object.getOwnPropertyDescriptor(typedArrayPrototype, "buffer").get;
var typedArrayByteOffset = Object.getOwnPropertyDescriptor(typedArrayPrototype, "byteOffset").get;
var typedArrayByteLength = Object.getOwnPropertyDescriptor(typedArrayPrototype, "byteLength").get;
var getBuffer = () => {
  const global = globalThis;
  return typeof global.process?.versions?.node === "string" && typeof global.Buffer === "function" ? global.Buffer : undefined;
};
var encodeBuffer = (bytes, encoding) => {
  const Buffer2 = getBuffer();
  if (Buffer2 === undefined)
    return;
  const byteLength = typedArrayByteLength.call(bytes);
  if (byteLength < 32)
    return;
  return Buffer2.from(typedArrayBuffer.call(bytes), typedArrayByteOffset.call(bytes), byteLength).toString(encoding);
};
var stripCrlf = (str) => str.indexOf(`
`) === -1 && str.indexOf("\r") === -1 ? str : str.replace(/[\n\r]/g, "");

// node_modules/effect/dist/encoding/Base64.js
var encode = (input) => encodeBytes(typeof input === "string" ? encoder.encode(input) : input);
var decode = (str) => {
  const stripped = stripCrlf(str);
  const length = stripped.length;
  if (length % 4 !== 0) {
    return fail3(new EncodingError({
      kind: "Decode",
      module: "Base64",
      input: stripped,
      message: `Length must be a multiple of 4, but is ${length}`
    }));
  }
  const index = stripped.indexOf("=");
  if (index !== -1 && (index < length - 2 || index === length - 2 && stripped[length - 1] !== "=")) {
    return fail3(new EncodingError({
      kind: "Decode",
      module: "Base64",
      input: stripped,
      message: "Found a '=' character, but it is not at the end"
    }));
  }
  const missingOctets = stripped.endsWith("==") ? 2 : stripped.endsWith("=") ? 1 : 0;
  const decodedLength = 3 * (length / 4) - missingOctets;
  const native = decodeNative(stripped, decodedLength, undefined);
  if (native)
    return succeed2(native);
  if (native === null) {
    const invalid = invalidCharacter.exec(stripped);
    if (invalid !== null) {
      return fail3(new EncodingError({
        kind: "Decode",
        module: "Base64",
        input: stripped,
        message: `Invalid character ${invalid[0]}`
      }));
    }
  }
  try {
    const result = new Uint8Array(decodedLength);
    for (let i = 0, j = 0;i < length; i += 4, j += 3) {
      const buffer = getCode(stripped.charCodeAt(i)) << 18 | getCode(stripped.charCodeAt(i + 1)) << 12 | getCode(stripped.charCodeAt(i + 2)) << 6 | getCode(stripped.charCodeAt(i + 3));
      result[j] = buffer >> 16;
      result[j + 1] = buffer >> 8 & 255;
      result[j + 2] = buffer & 255;
    }
    return succeed2(result);
  } catch (cause) {
    return fail3(new EncodingError({
      kind: "Decode",
      module: "Base64",
      input: stripped,
      message: cause instanceof Error ? cause.message : "Invalid input"
    }));
  }
};
var encodeBytes = (bytes) => {
  const length = bytes.length;
  const toBase64 = Uint8Array.prototype.toBase64;
  if (length >= 32) {
    if (typeof toBase64 === "function")
      return toBase64.call(bytes);
    const encoded = encodeBuffer(bytes, "base64");
    if (encoded !== undefined)
      return encoded;
  }
  return length < 128 ? encodeShort(bytes) : encodeLong(bytes);
};
var encodeShort = (bytes) => {
  const length = bytes.length;
  let result = "";
  let i;
  for (i = 2;i < length; i += 3) {
    result += alphabet[bytes[i - 2] >> 2];
    result += alphabet[(bytes[i - 2] & 3) << 4 | bytes[i - 1] >> 4];
    result += alphabet[(bytes[i - 1] & 15) << 2 | bytes[i] >> 6];
    result += alphabet[bytes[i] & 63];
  }
  if (i === length + 1) {
    result += alphabet[bytes[i - 2] >> 2];
    result += alphabet[(bytes[i - 2] & 3) << 4];
    result += "==";
  }
  if (i === length) {
    result += alphabet[bytes[i - 2] >> 2];
    result += alphabet[(bytes[i - 2] & 3) << 4 | bytes[i - 1] >> 4];
    result += alphabet[(bytes[i - 1] & 15) << 2];
    result += "=";
  }
  return result;
};
var encodeLong = (bytes) => {
  const length = bytes.length;
  const result = new Uint8Array(Math.ceil(length / 3) * 4);
  let i;
  let j = 0;
  for (i = 2;i < length; i += 3, j += 4) {
    result[j] = alphabetCodes[bytes[i - 2] >> 2];
    result[j + 1] = alphabetCodes[(bytes[i - 2] & 3) << 4 | bytes[i - 1] >> 4];
    result[j + 2] = alphabetCodes[(bytes[i - 1] & 15) << 2 | bytes[i] >> 6];
    result[j + 3] = alphabetCodes[bytes[i] & 63];
  }
  if (i === length + 1) {
    result[j] = alphabetCodes[bytes[i - 2] >> 2];
    result[j + 1] = alphabetCodes[(bytes[i - 2] & 3) << 4];
    result[j + 2] = paddingCode;
    result[j + 3] = paddingCode;
  }
  if (i === length) {
    result[j] = alphabetCodes[bytes[i - 2] >> 2];
    result[j + 1] = alphabetCodes[(bytes[i - 2] & 3) << 4 | bytes[i - 1] >> 4];
    result[j + 2] = alphabetCodes[(bytes[i - 1] & 15) << 2];
    result[j + 3] = paddingCode;
  }
  return decoder.decode(result);
};
var encoder = /* @__PURE__ */ new TextEncoder;
var decoder = /* @__PURE__ */ new TextDecoder("utf-8", {
  ignoreBOM: true
});
var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var alphabetCodes = /* @__PURE__ */ encoder.encode(alphabet);
var paddingCode = 61;
var invalidCharacter = /[^A-Za-z0-9+/=]/;
var codes = /* @__PURE__ */ new Uint8Array(123).fill(255);
for (let i = 0;i < alphabet.length; i++)
  codes[/* @__PURE__ */ alphabet.charCodeAt(i)] = i;
codes[61] = 0;
var getCode = (charCode) => {
  if (charCode >= codes.length || codes[charCode] === 255) {
    throw new TypeError(`Invalid character ${String.fromCharCode(charCode)}`);
  }
  return codes[charCode];
};

// node_modules/effect/dist/internal/redacted.js
var redactedRegistry = /* @__PURE__ */ new WeakMap;
var value = (self) => {
  if (redactedRegistry.has(self)) {
    return redactedRegistry.get(self);
  } else {
    throw new Error("Unable to get redacted value" + (self.label ? ` with label: "${self.label}"` : ""));
  }
};

// node_modules/effect/dist/Redacted.js
var TypeId5 = "~effect/Redacted";
var isRedacted = (u) => hasProperty2(u, TypeId5);
var make5 = (value, options) => {
  const self = Object.create(Proto2);
  if (options?.label) {
    self.label = options.label;
  }
  redactedRegistry.set(self, value);
  return self;
};
var Proto2 = {
  [TypeId5]: {
    _A: (_) => _
  },
  label: undefined,
  ...PipeInspectableProto,
  toJSON() {
    return this.toString();
  },
  toString() {
    return `<redacted${isString(this.label) ? ":" + this.label : ""}>`;
  },
  [symbol]() {
    return hash(redactedRegistry.get(this));
  },
  [symbol2](that) {
    return isRedacted(that) && equals(redactedRegistry.get(this), redactedRegistry.get(that));
  }
};
var value2 = value;

// node_modules/effect/dist/internal/schema/annotations.js
function resolve5(ast) {
  return ast.checks ? ast.checks[ast.checks.length - 1].annotations : ast.annotations;
}
var STRUCTURAL_ANNOTATION_KEY = "~structural";
var SENTINELS_ANNOTATION_KEY = "~sentinels";
var CONSTRUCTOR_ANNOTATION_KEY = "~constructor";
var getExpected = /* @__PURE__ */ memoize((ast) => {
  const identifier = resolve5(ast)?.identifier;
  if (typeof identifier === "string")
    return identifier;
  return ast.getExpected(getExpected);
});

// node_modules/effect/dist/internal/schema/parser.js
var missing = /* @__PURE__ */ Symbol.for("effect/schema/parser/missing");
var succeed6 = succeed4;
var missingExit = /* @__PURE__ */ succeed6(missing);
var sameExit = /* @__PURE__ */ Object.assign(/* @__PURE__ */ succeed6(missing), {
  [missing]: true
});
var isSameExit = (result) => result[missing] === true;
var toOption = (value) => value === missing ? none2() : some2(value);
var fromOptionExit = (option) => option._tag === "None" ? missingExit : succeed6(option.value);

// node_modules/effect/dist/SchemaIssue.js
var TypeId6 = "~effect/SchemaIssue/Issue";
function isIssue(u) {
  return hasProperty2(u, TypeId6) && u[TypeId6] === TypeId6;
}
function hasInput(issue) {
  return Object.hasOwn(issue, "input");
}

class IssueNodeImpl {
  [TypeId6] = TypeId6;
  constructor(input, options) {
    if (options?.reportInput === true && input !== missing) {
      this.input = input;
    }
  }
}
var Filter = class extends IssueNodeImpl {
  _tag = "Filter";
  filter;
  issue;
  constructor(filter, issue, input, options) {
    super(input, options);
    this.filter = filter;
    this.issue = issue;
  }
};
var Encoding = class extends IssueNodeImpl {
  _tag = "Encoding";
  ast;
  issue;
  constructor(ast, issue, input, options) {
    super(input, options);
    this.ast = ast;
    this.issue = issue;
  }
};
var Pointer = class extends IssueNodeImpl {
  _tag = "Pointer";
  path;
  issue;
  constructor(path, issue) {
    super();
    this.path = path;
    this.issue = issue;
  }
};
var MissingKey = class extends IssueNodeImpl {
  _tag = "MissingKey";
  annotations;
  constructor(annotations) {
    super();
    this.annotations = annotations;
  }
};
var UnexpectedKey = class extends IssueNodeImpl {
  _tag = "UnexpectedKey";
  ast;
  constructor(ast, input, options) {
    super(input, options);
    this.ast = ast;
  }
};
var Composite = class extends IssueNodeImpl {
  _tag = "Composite";
  ast;
  issues;
  constructor(ast, issues, input, options) {
    super(input, options);
    this.ast = ast;
    this.issues = issues;
  }
};
var InvalidType = class extends IssueNodeImpl {
  _tag = "InvalidType";
  ast;
  constructor(ast, input, options) {
    super(input, options);
    this.ast = ast;
  }
};
var InvalidValue = class extends IssueNodeImpl {
  _tag = "InvalidValue";
  annotations;
  constructor(annotations, input, options) {
    super(input, options);
    this.annotations = annotations;
  }
};
var AnyOf = class extends IssueNodeImpl {
  _tag = "AnyOf";
  ast;
  issues;
  constructor(ast, issues, input, options) {
    super(input, options);
    this.ast = ast;
    this.issues = issues;
  }
};
var OneOf = class extends IssueNodeImpl {
  _tag = "OneOf";
  ast;
  successes;
  constructor(ast, successes, input, options) {
    super(input, options);
    this.ast = ast;
    this.successes = successes;
  }
};
function makeFilterIssue(entry, input, options) {
  if (isIssue(entry)) {
    return entry;
  }
  if (typeof entry === "string") {
    return new InvalidValue({
      message: entry
    }, input, options);
  }
  const inner = typeof entry.issue === "string" ? new InvalidValue({
    message: entry.issue
  }, input, options) : entry.issue;
  return new Pointer(entry.path, inner);
}
function makeSingle(out, input, options) {
  if (out === undefined) {
    return;
  }
  if (typeof out === "boolean") {
    return out ? undefined : new InvalidValue(undefined, input, options);
  }
  return makeFilterIssue(out, input, options);
}
function normalizeFilterOutput(ast, out, input, options) {
  if (Array.isArray(out)) {
    if (!isReadonlyArrayNonEmpty(out)) {
      return;
    }
    return out.length === 1 ? makeFilterIssue(out[0], input, options) : new Composite(ast, map(out, (entry) => makeFilterIssue(entry, input, options)), input, options);
  }
  return makeSingle(out, input, options);
}
var defaultLeafHook = (issue) => {
  const message = findMessage(issue);
  if (message !== undefined)
    return message;
  switch (issue._tag) {
    case "InvalidType":
      return getExpectedMessage(getExpected(issue.ast), issue);
    case "InvalidValue": {
      const expected = findExpected(issue);
      if (expected !== undefined)
        return getExpectedMessage(expected, issue);
      const input = formatInput(issue);
      return input === undefined ? "Expected a valid value" : `Invalid data ${input}`;
    }
    case "MissingKey":
      return "Missing key";
    case "UnexpectedKey": {
      const input = formatInput(issue);
      return input === undefined ? "Expected no excess property" : `Unexpected key with value ${input}`;
    }
    case "Forbidden":
      return "Forbidden operation";
    case "OneOf": {
      const input = formatInput(issue);
      return input === undefined ? "Expected exactly one member to match" : `Expected exactly one member to match the input ${input}`;
    }
  }
};
var defaultCheckHook = (issue) => findMessage(issue) ?? findMessage(issue.issue);
function formatInput(issue) {
  return hasInput(issue) ? format(issue.input) : undefined;
}
function findExpected(issue) {
  const expected = issue.annotations?.expected;
  return typeof expected === "string" ? expected : undefined;
}
function getExpectedMessage(expected, issue) {
  const input = formatInput(issue);
  return input === undefined ? `Expected ${expected}` : `Expected ${expected}, got ${input}`;
}
function getFilterMessage(issue, checkHook) {
  const message = checkHook(issue);
  if (message !== undefined || issue.issue._tag !== "InvalidValue")
    return message;
  const expected = findExpected(issue.issue);
  return expected === undefined ? getExpectedMessage(formatCheck(issue.filter), issue) : getExpectedMessage(expected, issue.issue);
}
function formatCheck(check) {
  const expected = check.annotations?.expected;
  if (typeof expected === "string")
    return expected;
  switch (check._tag) {
    case "Filter":
      return "<filter>";
    case "FilterGroup":
      return check.checks.map((check) => formatCheck(check)).join(" & ");
  }
}
function makeFormatterDefault() {
  return (issue) => formatIssue(issue, "");
}
var defaultFormatter = /* @__PURE__ */ makeFormatterDefault();
function formatIssue(issue, path, messageOverride) {
  let message;
  switch (issue._tag) {
    case "Filter":
      return formatIssue(issue.issue, path, messageOverride ?? getFilterMessage(issue, defaultCheckHook));
    case "Encoding":
      return formatIssue(issue.issue, path, messageOverride);
    case "Pointer":
      return formatIssue(issue.issue, path + formatPath(issue.path), messageOverride);
    case "Composite":
    case "AnyOf": {
      if (issue._tag === "Composite" || issue.issues.length > 0) {
        return issue.issues.map((issue) => formatIssue(issue, path, messageOverride)).join(`
`);
      }
      message = messageOverride ?? findMessage(issue) ?? getExpectedMessage(getExpected(issue.ast), issue);
      break;
    }
    default:
      message = messageOverride ?? defaultLeafHook(issue);
      break;
  }
  return path ? `${message}
  at ${path}` : message;
}
function findMessage(issue) {
  if (issue._tag === "Pointer" || issue._tag === "Composite")
    return;
  if (issue._tag === "Encoding")
    return findMessage(issue.issue);
  const annotations = issue._tag === "Filter" ? issue.filter.annotations : "annotations" in issue ? issue.annotations : issue.ast.annotations;
  const message = annotations?.[issue._tag === "MissingKey" ? "messageMissingKey" : issue._tag === "UnexpectedKey" ? "messageUnexpectedKey" : "message"];
  if (typeof message === "string")
    return message;
}

// node_modules/effect/dist/internal/schema/cause.js
function getSchemaIssue(cause) {
  let issue;
  for (const reason of cause.reasons) {
    if (!isFailReason2(reason) || !isIssue(reason.error)) {
      return;
    }
    issue ??= reason.error;
  }
  return issue;
}
function getSchemaIssueOrThrow(cause, message) {
  const issue = getSchemaIssue(cause);
  if (issue === undefined) {
    throw new Error(message, {
      cause
    });
  }
  return issue;
}

// node_modules/effect/dist/SchemaGetter.js
var makeGetter = (fields) => Object.assign(Object.create(Prototype), fields);
var passthrough_ = /* @__PURE__ */ makeGetter({
  _tag: "Passthrough"
});
function passthrough() {
  return passthrough_;
}
function transform(f) {
  return makeGetter({
    _tag: "Transform",
    transform: f
  });
}
function transformEffect(f) {
  return makeGetter({
    _tag: "TransformEffect",
    transform: f
  });
}
function Number3() {
  return transform(globalThis.Number);
}
function encodeWithWellFormedString(encode) {
  return transformEffect((input, options) => typeof input === "string" && !isWellFormed(input) ? fail6(new InvalidValue({
    expected: "a well-formed Unicode string"
  }, input, options)) : succeed5(encode(input)));
}
function encodeBase64() {
  return encodeWithWellFormedString(encode);
}
function decodeBase64() {
  return transformEffect((input, options) => mapErrorEager2(fromResult2(decode(input)), () => new InvalidValue({
    expected: "a valid Base64 string"
  }, input, options)));
}

// node_modules/effect/dist/SchemaTransformation.js
var TypeId7 = "~effect/SchemaTransformation/Transformation";
var Transformation = class extends Class {
  [TypeId7] = TypeId7;
  _tag = "Transformation";
  decode;
  encode;
  constructor(decode, encode) {
    super();
    this.decode = decode;
    this.encode = encode;
  }
  flip() {
    return new Transformation(this.encode, this.decode);
  }
};
function isTransformation(u) {
  return hasProperty2(u, TypeId7) && u[TypeId7] === TypeId7;
}
var makeTransformation = (options) => {
  if (isTransformation(options)) {
    return options;
  }
  return new Transformation(options.decode, options.encode);
};
function transformEffect2(options) {
  return new Transformation(transformEffect(options.decode), transformEffect(options.encode));
}
function transform2(options) {
  return new Transformation(transform(options.decode), transform(options.encode));
}
var passthrough_2 = /* @__PURE__ */ new Transformation(/* @__PURE__ */ passthrough(), /* @__PURE__ */ passthrough());
function passthrough2() {
  return passthrough_2;
}
var numberFromString = /* @__PURE__ */ new Transformation(/* @__PURE__ */ Number3(), /* @__PURE__ */ transform((n) => Object.is(n, -0) ? "-0" : globalThis.String(n)));
var urlFromString = /* @__PURE__ */ transformEffect2({
  decode: (s, options) => URL.canParse(s) ? succeed5(new URL(s)) : fail6(new InvalidValue({
    expected: "a valid URL string"
  }, s, options)),
  encode: (url) => succeed5(url.href)
});
var uint8ArrayFromBase64String = /* @__PURE__ */ new Transformation(/* @__PURE__ */ decodeBase64(), /* @__PURE__ */ encodeBase64());

// node_modules/effect/dist/SchemaAST.js
function makeGuard(tag) {
  return (ast) => ast._tag === tag;
}
var isDeclaration = /* @__PURE__ */ makeGuard("Declaration");
var isNever2 = /* @__PURE__ */ makeGuard("Never");
var isLiteral = /* @__PURE__ */ makeGuard("Literal");
var isUniqueSymbol = /* @__PURE__ */ makeGuard("UniqueSymbol");
var isArrays = /* @__PURE__ */ makeGuard("Arrays");
var isObjects = /* @__PURE__ */ makeGuard("Objects");
var isSuspend = /* @__PURE__ */ makeGuard("Suspend");
var Link = class {
  to;
  transformation;
  constructor(to, transformation) {
    this.to = to;
    this.transformation = transformation;
  }
};
var defaultParseOptions = {};
var Context = class {
  isOptional;
  isMutable;
  constructorDefault;
  annotations;
  constructor(isOptional, isMutable, constructorDefault = undefined, annotations = undefined) {
    this.isOptional = isOptional;
    this.isMutable = isMutable;
    this.constructorDefault = constructorDefault;
    this.annotations = annotations;
  }
};
var TypeId8 = "~effect/Schema";

class ASTNodeImpl {
  [TypeId8] = TypeId8;
  annotations;
  checks;
  encoding;
  context;
  constructor(annotations = undefined, checks = undefined, encoding = undefined, context = undefined) {
    this.annotations = annotations;
    this.checks = checks;
    this.encoding = encoding;
    this.context = context;
  }
  toString() {
    return `<${this._tag}>`;
  }
}
function flipChecks(ast) {
  return ast.checks === ast.encodingChecks ? ast : copy(ast, {
    checks: ast.encodingChecks,
    encodingChecks: ast.checks,
    encoding: undefined
  });
}
var Declaration = class extends ASTNodeImpl {
  _tag = "Declaration";
  typeParameters;
  run;
  encodingChecks;
  encodingRun;
  constructor(typeParameters, run, annotations, checks, encoding, context, encodingChecks, encodingRun) {
    super(annotations, checks, encoding, context);
    this.typeParameters = typeParameters;
    this.run = run;
    this.encodingChecks = encodingChecks;
    this.encodingRun = encodingRun;
  }
  getParser() {
    let run;
    return (input, options) => {
      if (input === missing)
        return missingExit;
      run ??= this.run(this.typeParameters);
      try {
        return run(input, this, options);
      } catch (error) {
        return die3(error);
      }
    };
  }
  recur(recur) {
    const typeParameters = mapOrSame(this.typeParameters, recur);
    return typeParameters === this.typeParameters ? this : copy(this, {
      typeParameters,
      encoding: undefined
    });
  }
  flip(recur) {
    const out = flipChecks(this.recur(recur));
    return this.run === this.encodingRun ? out : copy(out, {
      run: this.encodingRun ?? this.run,
      encodingRun: this.run,
      encoding: undefined
    });
  }
  getExpected() {
    const expected = this.annotations?.expected;
    if (typeof expected === "string")
      return expected;
    return "<Declaration>";
  }
};
var Null = class extends ASTNodeImpl {
  _tag = "Null";
  getParser() {
    return fromConst(this, null);
  }
  getExpected() {
    return "null";
  }
};
var null_ = /* @__PURE__ */ new Null;
var Undefined = class extends ASTNodeImpl {
  _tag = "Undefined";
  getParser() {
    return fromConst(this, undefined);
  }
  toCodecJson() {
    return replaceEncoding(this, [undefinedToNull]);
  }
  getExpected() {
    return "undefined";
  }
};
var undefinedToNull = /* @__PURE__ */ new Link(null_, /* @__PURE__ */ new Transformation(/* @__PURE__ */ transform(() => {
  return;
}), /* @__PURE__ */ transform(() => null)));
var undefined_2 = /* @__PURE__ */ new Undefined;
var Unknown = class extends ASTNodeImpl {
  _tag = "Unknown";
  getParser() {
    return fromRefinement(this, isUnknown);
  }
  getExpected() {
    return "unknown";
  }
};
var unknown = /* @__PURE__ */ new Unknown;
var Literal = class extends ASTNodeImpl {
  _tag = "Literal";
  constructor(literal, annotations, checks, encoding, context) {
    super(annotations, checks, encoding, context);
    if (typeof literal === "number" && !globalThis.Number.isFinite(literal)) {
      throw new Error(`A numeric literal must be finite, got ${format(literal)}`);
    }
    this.literal = literal;
  }
  getParser() {
    const literal = this.literal;
    return fromRefinement(this, (input) => input === literal);
  }
  matchPart(s, _options) {
    return s === globalThis.String(this.literal) ? this.literal : undefined;
  }
  toCodecJson() {
    return typeof this.literal === "bigint" ? literalToString(this) : this;
  }
  toCodecStringTree() {
    return typeof this.literal === "string" ? this : literalToString(this);
  }
  getExpected() {
    return typeof this.literal === "string" ? JSON.stringify(this.literal) : globalThis.String(this.literal);
  }
};
function literalToString(ast) {
  const literalAsString = globalThis.String(ast.literal);
  return replaceEncoding(ast, [new Link(new Literal(literalAsString), new Transformation(transform(() => ast.literal), transform(() => literalAsString)))]);
}
var String4 = class extends ASTNodeImpl {
  _tag = "String";
  getParser() {
    return fromRefinement(this, isString);
  }
  matchPart(s, options) {
    const checks = this.checks;
    return checks && !options.disableChecks && collectIssues(checks, s, undefined, this, options) ? undefined : s;
  }
  getExpected() {
    return "string";
  }
};
var string2 = /* @__PURE__ */ new String4;
var Number4 = class extends ASTNodeImpl {
  _tag = "Number";
  getParser() {
    return fromRefinement(this, isNumber);
  }
  matchKey(s, options) {
    return this._match(isStringNumberRegExp, s, options);
  }
  matchPart(s, options) {
    return this._match(isStringFiniteRegExp, s, options);
  }
  getPrefixEnd(input, pos) {
    templateNumberPrefix.lastIndex = pos;
    return templateNumberPrefix.test(input) ? templateNumberPrefix.lastIndex : pos - 1;
  }
  _match(regexp, s, options) {
    if (!regexp.test(s))
      return;
    const value = globalThis.Number(s);
    if (options.disableChecks || !this.checks)
      return value;
    return collectIssues(this.checks, value, undefined, this, options) ? undefined : value;
  }
  toCodecJson() {
    if (this.checks && (hasCheck(this.checks, "effect/schema/isFinite") || hasCheck(this.checks, "effect/schema/isInt"))) {
      return this;
    }
    return replaceEncoding(this, [numberToJson]);
  }
  toCodecStringTree() {
    if (this.toCodecJson() === this) {
      return replaceEncoding(this, [finiteToString]);
    }
    return replaceEncoding(this, [numberToString]);
  }
  getExpected() {
    return "number";
  }
};
function hasCheck(checks, id) {
  return checks.some((check) => check.annotations?.representation?.id === id || check._tag === "FilterGroup" && hasCheck(check.checks, id));
}
var number2 = /* @__PURE__ */ new Number4;
var Arrays = class extends ASTNodeImpl {
  _tag = "Arrays";
  isMutable;
  elements;
  rest;
  encodingChecks;
  constructor(isMutable, elements, rest, annotations, checks, encoding, context, encodingChecks) {
    super(annotations, checks, encoding, context);
    this.isMutable = isMutable;
    this.elements = elements;
    this.rest = rest;
    this.encodingChecks = encodingChecks;
    let hasOptional = false;
    for (let i = 0;i < elements.length; i++) {
      if (isOptional(elements[i])) {
        hasOptional = true;
      } else if (hasOptional) {
        throw new Error("A required element cannot follow an optional element. ts(1257)");
      }
    }
    if (hasOptional && rest.length > 1) {
      throw new Error("A required element cannot follow an optional element. ts(1257)");
    }
    for (let i = 1;i < rest.length; i++) {
      if (isOptional(rest[i])) {
        throw new Error("An optional element cannot follow a rest element. ts(1266)");
      }
    }
  }
  getParser(compile, compileField = compile) {
    const ast = this;
    let elements;
    let rest;
    let itemRefinement;
    const elementLen = ast.elements.length;
    const tailLen = Math.max(0, ast.rest.length - 1);
    function getParser(tailThreshold, index) {
      if (index < elementLen) {
        return elements[index];
      } else if (index >= tailThreshold) {
        return rest[index - tailThreshold + 1];
      }
      return rest[0];
    }
    const finish = (state) => {
      const {
        input,
        len,
        options
      } = state;
      if (ast.rest.length === 0 && len > elementLen) {
        for (let i = elementLen;i < len; i++) {
          const unexpected = new UnexpectedKey(ast, input[i], options);
          const failure = addIssue(state, ast, new Pointer([i], unexpected));
          if (failure)
            return failure;
        }
      }
      if (state.issues) {
        return fail6(new Composite(ast, state.issues, input, options));
      }
      return succeed6(state.output);
    };
    const parse = (input, options) => {
      const len = input.length;
      const concurrency = options.concurrency === undefined ? 1 : resolveConcurrency(options.concurrency);
      const output = [];
      const refinement = concurrency === 1 ? itemRefinement : undefined;
      let start = 0;
      let item;
      if (refinement !== undefined) {
        while (start < len && refinement(item = input[start]))
          output[start++] = item;
        if (start === len)
          return succeed6(output);
      }
      const state = {
        ast,
        getParser,
        input,
        len,
        tailThreshold: Math.max(elementLen, len - tailLen),
        output,
        issues: undefined,
        options
      };
      if (refinement !== undefined) {
        const exit = rest[0].parser(item, options);
        const terminal = stepArray(state, item, exit, start++);
        if (terminal)
          return terminal;
      }
      const end = ast.rest.length === 0 ? elementLen : Math.max(len, elementLen + tailLen);
      const eff = concurrency === 1 ? parseArray(state, input, start, end) : parseArrayConcurrent(state, input, {
        concurrency,
        end
      });
      if (!eff)
        return finish(state);
      if (effectIsExit(eff))
        return flatMapEager2(eff, () => finish(state));
      let first = true;
      return suspend2(() => {
        if (!first)
          return parse(input, options);
        first = false;
        return flatMap2(eff, () => finish(state));
      });
    };
    return (input, options) => {
      if (input === missing)
        return missingExit;
      try {
        if (!Array.isArray(input)) {
          return fail6(new InvalidType(ast, input, options));
        }
        if (!elements) {
          elements = ast.elements.map((ast) => ({
            ast,
            parser: compileField(ast)
          }));
          rest = ast.rest.map((ast) => ({
            ast,
            parser: compileField(ast)
          }));
          if (elementLen === 0 && rest.length === 1)
            itemRefinement = refinements.get(rest[0].parser);
        }
        return parse(input, options);
      } catch (error) {
        return die3(error);
      }
    };
  }
  recur(recur) {
    const elements = mapOrSame(this.elements, recur);
    const rest = mapOrSame(this.rest, recur);
    return elements === this.elements && rest === this.rest ? this : new Arrays(this.isMutable, elements, rest, this.annotations, this.checks, undefined, this.context, this.encodingChecks);
  }
  flip(recur) {
    return flipChecks(this.recur(recur));
  }
  getExpected() {
    return "array";
  }
};
function stepArray(s, item, exit, i) {
  if (exit._tag === "Failure") {
    return wrapPropertyKeyIssue(s, s.ast, i, exit);
  }
  const value = isSameExit(exit) ? item : exit[args];
  if (value !== missing) {
    s.output[i] = value;
  } else {
    const p = s.getParser(s.tailThreshold, i);
    if (isOptional(p.ast))
      return;
    return addIssue(s, s.ast, new Pointer([i], new MissingKey(p.ast.context?.annotations)));
  }
}
var parseArrayOptions = {
  onItem(s, item, i) {
    const value = i < s.len ? item : missing;
    return s.getParser(s.tailThreshold, i).parser(value, s.options);
  },
  step: stepArray
};
var parseArray = /* @__PURE__ */ iterateEager()(parseArrayOptions);
var parseArrayConcurrent = /* @__PURE__ */ iterateConcurrent()(parseArrayOptions);
var wrapPropertyKeyIssue = (s, ast, key, exit) => {
  if (exit.cause.reasons.length === 0) {
    return exit;
  }
  const issue = getSchemaIssue(exit.cause);
  if (issue === undefined) {
    return failCause2(map3(exit.cause, (issue) => new Composite(ast, [new Pointer([key], issue)], s.input, s.options)));
  }
  return addIssue(s, ast, new Pointer([key], issue));
};
var addIssue = (s, ast, issue) => {
  if (s.options.errors !== "all") {
    return fail5(new Composite(ast, [issue], s.input, s.options));
  }
  if (s.issues)
    s.issues.push(issue);
  else
    s.issues = [issue];
};
var FINITE_PATTERN = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[Ee][+-]?\\d+)?";
function getIndexSignatureKeys(input, parameter, options = defaultParseOptions) {
  let stringKeys;
  let symbolKeys;
  function go(parameter) {
    switch (parameter._tag) {
      case "String":
      case "TemplateLiteral":
        return (stringKeys ??= Object.keys(input)).filter((k) => parameter.matchPart(k, options) !== undefined);
      case "Number":
        return (stringKeys ??= Object.keys(input)).filter((k) => parameter.matchKey(k, options) !== undefined);
      case "Symbol":
        return (symbolKeys ??= Object.getOwnPropertySymbols(input)).filter((k) => Object.prototype.propertyIsEnumerable.call(input, k) && parameter.matchKey(k, options) !== undefined);
      case "Union":
        return [...new Set(parameter.types.flatMap(go))];
      default:
        return [];
    }
  }
  return go(parameterFromPropertyKey(toEncoded(parameter)));
}
var PropertySignature = class {
  name;
  type;
  constructor(name, type) {
    this.name = name;
    this.type = type;
  }
};
function isIndexSignatureParameterSide(ast) {
  switch (ast._tag) {
    case "String":
    case "Number":
    case "Symbol":
    case "TemplateLiteral":
      return true;
    case "Union":
      return ast.types.every(isIndexSignatureParameterSide);
    default:
      return false;
  }
}
function isIndexSignatureParameterEncodedSide(ast) {
  const encoded = getLastEncoding(ast);
  switch (encoded._tag) {
    case "String":
    case "Number":
    case "Symbol":
    case "TemplateLiteral":
      return true;
    case "Union":
      return encoded.types.every(isIndexSignatureParameterEncodedSide);
    default:
      return false;
  }
}
function isIndexSignatureParameter(ast) {
  return isIndexSignatureParameterSide(ast) && isIndexSignatureParameterEncodedSide(ast);
}
var IndexSignature = class {
  parameter;
  type;
  constructor(parameter, type) {
    if (!isIndexSignatureParameter(parameter)) {
      throw new Error(`Invalid index signature parameter ${parameter._tag}`);
    }
    this.parameter = parameter;
    this.type = type;
    if (isOptional(type) || type.encoding !== undefined && isOptional(toEncoded(type))) {
      throw new Error("Cannot use `Schema.optionalKey` or `Schema.optional` with index signatures. Index signatures already allow keys to be absent; use `Schema.UndefinedOr` to allow `undefined` values.");
    }
  }
};
var Objects = class extends ASTNodeImpl {
  _tag = "Objects";
  propertySignatures;
  indexSignatures;
  encodingChecks;
  constructor(propertySignatures, indexSignatures, annotations, checks, encoding, context, encodingChecks) {
    super(annotations, checks, encoding, context);
    this.propertySignatures = propertySignatures;
    this.indexSignatures = indexSignatures;
    this.encodingChecks = encodingChecks;
  }
  getParser(compile, compileField = compile) {
    const ast = this;
    const hasProperties = ast.propertySignatures.length;
    const indexCount = ast.indexSignatures.length;
    if (!hasProperties && !indexCount) {
      return fromRefinement(ast, isNotNullish);
    }
    let properties;
    let indexes;
    const compileMembers = () => {
      if (!properties) {
        properties = ast.propertySignatures.map((ps) => ({
          parser: compileField(ps.type),
          name: ps.name,
          type: ps.type,
          ownOnly: requiresOwnProperty(ps.name)
        }));
        indexes = indexCount ? ast.indexSignatures.map((is) => ({
          is,
          parserKey: compile(parameterFromPropertyKey(is.parameter)),
          parserValue: compileField(is.type)
        })) : undefined;
      }
      return properties;
    };
    const makeFallback = () => {
      const expectedKeys = new Set(ast.propertySignatures.map((ps) => typeof ps.name === "number" ? globalThis.String(ps.name) : ps.name));
      const finishIndex = (s, key, k2, inputValue, exitValue) => {
        if (exitValue._tag === "Failure") {
          return wrapPropertyKeyIssue(s, ast, key, exitValue) ?? void_2;
        }
        const value = isSameExit(exitValue) ? inputValue : exitValue[args];
        if (k2 !== missing && value !== missing) {
          if (hasProperties && (expectedKeys.has(key) || expectedKeys.has(typeof k2 === "number" ? globalThis.String(k2) : k2)))
            return void_2;
          assignProperty(s.out, k2, value);
        }
        return void_2;
      };
      const parseIndex = (s, key, index, exitKey) => {
        if (!exitKey) {
          const eff = index.parserKey(key, s.options);
          if (!effectIsExit(eff)) {
            return flatMap2(exit2(eff), (exit) => parseIndex(s, key, index, exit));
          }
          exitKey = eff;
        }
        if (exitKey._tag === "Failure") {
          return wrapPropertyKeyIssue(s, ast, key, exitKey) ?? void_2;
        }
        const k2 = isSameExit(exitKey) ? key : exitKey[args];
        const inputValue = s.input[key];
        const result = index.parserValue(inputValue, s.options);
        return effectIsExit(result) ? finishIndex(s, key, k2, inputValue, result) : flatMap2(exit2(result), (exit) => finishIndex(s, key, k2, inputValue, exit));
      };
      const parseStringIndex = (s, key, index) => {
        const inputValue = s.input[key];
        const result = index.parserValue(inputValue, s.options);
        return effectIsExit(result) ? finishIndex(s, key, key, inputValue, result) : flatMap2(exit2(result), (exit) => finishIndex(s, key, key, inputValue, exit));
      };
      const parseIndexes = indexCount ? iterateConcurrent()({
        onItem: (s, [key, index]) => index.is.parameter === string2 ? parseStringIndex(s, key, index) : parseIndex(s, key, index),
        step: (_s, _item, exit) => exit._tag === "Failure" ? exit : undefined
      }) : undefined;
      return fnUntracedEager2(function* (input, options) {
        if (input === missing) {
          return missing;
        }
        if (!(typeof input === "object" && input !== null && !Array.isArray(input))) {
          return yield* fail6(new InvalidType(ast, input, options));
        }
        compileMembers();
        const record = input;
        const out = {};
        const state = {
          ast,
          input: record,
          out,
          issues: undefined,
          options
        };
        const onExcessPropertyError = options.onExcessProperty === "error";
        const concurrency = options.concurrency === undefined ? 1 : resolveConcurrency(options.concurrency);
        const indexKeys = indexCount && onExcessPropertyError ? ast.indexSignatures.map((index) => getIndexSignatureKeys(record, index.parameter, options)) : undefined;
        if (onExcessPropertyError) {
          const coveredKeys = indexKeys ? new Set(expectedKeys) : expectedKeys;
          if (indexKeys) {
            for (const keys of indexKeys) {
              for (const key of keys)
                coveredKeys.add(key);
            }
          }
          const inputKeys = ownEnumerableKeys(record);
          for (let i = 0;i < inputKeys.length; i++) {
            const key = inputKeys[i];
            if (!coveredKeys.has(key)) {
              const unexpected = new UnexpectedKey(ast, record[key], options);
              const failure = addIssue(state, ast, new Pointer([key], unexpected));
              if (failure)
                return yield* failure;
            }
          }
        }
        if (hasProperties) {
          const eff = concurrency === 1 ? parseProperties(state, properties) : parsePropertiesConcurrent(state, properties, {
            concurrency
          });
          if (eff)
            yield* eff;
        }
        if (indexCount && concurrency === 1) {
          for (let i = 0;i < indexCount; i++) {
            const index = indexes[i];
            const parse = index.is.parameter === string2 ? parseStringIndex : parseIndex;
            const keys = indexKeys?.[i] ?? (index.is.parameter === string2 ? Object.keys(record) : getIndexSignatureKeys(record, index.is.parameter, options));
            for (let j = 0;j < keys.length; j++) {
              const eff = parse(state, keys[j], index);
              if (!effectIsExit(eff))
                yield* eff;
              else if (eff._tag === "Failure")
                return yield* eff;
            }
          }
        } else if (parseIndexes) {
          const keyPairs = empty();
          for (let i = 0;i < indexCount; i++) {
            const index = indexes[i];
            const keys = indexKeys?.[i] ?? (index.is.parameter === string2 ? Object.keys(record) : getIndexSignatureKeys(record, index.is.parameter, options));
            for (let j = 0;j < keys.length; j++) {
              keyPairs.push([keys[j], index]);
            }
          }
          const eff = parseIndexes(state, keyPairs, {
            concurrency
          });
          if (eff)
            yield* eff;
        }
        if (state.issues) {
          return yield* fail6(new Composite(ast, state.issues, input, options));
        }
        return out;
      });
    };
    if (indexCount)
      return makeFallback();
    let fallback;
    const resume = (snapshot, index, pending) => {
      const property = properties[index];
      return flatMap2(exit2(pending), (exit) => {
        const state = {
          ...snapshot,
          out: {
            ...snapshot.out
          }
        };
        const terminal = stepProperty(state, property, exit);
        if (terminal)
          return terminal;
        const done = () => succeed6(state.out);
        const eff = parseProperties(state, properties.slice(index + 1));
        return eff ? flatMapEager2(eff, done) : done();
      });
    };
    return (input, options) => {
      if (input === missing)
        return missingExit;
      if (options.errors === "all" || options.onExcessProperty !== undefined || options.concurrency !== undefined && resolveConcurrency(options.concurrency) !== 1) {
        return (fallback ??= makeFallback())(input, options);
      }
      if (!(typeof input === "object" && input !== null && !Array.isArray(input))) {
        return fail6(new InvalidType(ast, input, options));
      }
      const props = compileMembers();
      const record = input;
      const out = {};
      const state = {
        ast,
        input: record,
        out,
        issues: undefined,
        options
      };
      try {
        for (let index = 0;index < props.length; index++) {
          const property = props[index];
          const name = property.name;
          const hasKey = property.ownOnly ? Object.hasOwn(record, name) : name in record;
          const value = hasKey ? record[name] : missing;
          const exit = property.parser(value, options);
          if (!effectIsExit(exit)) {
            return resume(state, index, exit);
          }
          if (isSameExit(exit)) {
            if (hasKey)
              assignProperty(out, name, value);
            continue;
          }
          const terminal = stepProperty(state, property, exit);
          if (terminal)
            return terminal;
        }
      } catch (error) {
        return die3(error);
      }
      return succeed6(out);
    };
  }
  recur(recur, recurParameter = recur) {
    const props = mapOrSame(this.propertySignatures, (ps) => {
      const t = recur(ps.type);
      return t === ps.type ? ps : new PropertySignature(ps.name, t);
    });
    const indexes = mapOrSame(this.indexSignatures, (is) => {
      const p = recurParameter(is.parameter);
      const t = recur(is.type);
      return p === is.parameter && t === is.type ? is : new IndexSignature(p, t);
    });
    return props === this.propertySignatures && indexes === this.indexSignatures ? this : copy(this, {
      propertySignatures: props,
      indexSignatures: indexes,
      encoding: undefined
    });
  }
  flip(recur) {
    return flipChecks(this.recur(recur));
  }
  getExpected() {
    if (this.propertySignatures.length === 0 && this.indexSignatures.length === 0)
      return "object | array";
    return "object";
  }
};
function stepProperty(s, p, exit) {
  if (exit._tag === "Failure") {
    return wrapPropertyKeyIssue(s, s.ast, p.name, exit);
  }
  if (isSameExit(exit))
    return;
  const value = exit[args];
  if (value !== missing) {
    assignProperty(s.out, p.name, value);
    return;
  }
  delete s.out[p.name];
  if (!isOptional(p.type)) {
    return addIssue(s, s.ast, new Pointer([p.name], new MissingKey(p.type.context?.annotations)));
  }
}
var parsePropertiesOptions = {
  onItem(s, p) {
    if (!(p.ownOnly ? Object.hasOwn(s.input, p.name) : p.name in s.input)) {
      return p.parser(missing, s.options);
    }
    const value = s.input[p.name];
    assignProperty(s.out, p.name, value);
    return p.parser(value, s.options);
  },
  step: stepProperty
};
var parseProperties = /* @__PURE__ */ iterateEager()(parsePropertiesOptions);
var parsePropertiesConcurrent = /* @__PURE__ */ iterateConcurrent()(parsePropertiesOptions);
function combineChecks(a, b) {
  if (!a)
    return b;
  if (!b)
    return a;
  return [...a, ...b];
}
function struct(fields, checks, annotations) {
  return new Objects(ownEnumerableKeys(fields).map((key) => {
    return new PropertySignature(key, fields[key].ast);
  }), [], annotations, checks);
}
function getAST(self) {
  return self.ast;
}
function union(members, options, checks) {
  return new Union(members.map(getAST), options, undefined, checks);
}
var toCandidate = /* @__PURE__ */ memoizeIdempotent((ast) => {
  while (true) {
    if (isSuspend(ast))
      return unknown;
    const encoding = ast.encoding;
    if (!encoding) {
      return ast.recur?.(toCandidate, identity2) ?? ast;
    }
    if (encoding.some((link) => link.transformation._tag === "Middleware" && link.transformation.decode !== identity2))
      return unknown;
    ast = encoding[encoding.length - 1].to;
  }
});
function getCandidateTypes(ast) {
  switch (ast._tag) {
    case "Null":
      return ["null"];
    case "Undefined":
      return ["undefined"];
    case "String":
    case "TemplateLiteral":
      return ["string"];
    case "Number":
      return ["number"];
    case "Boolean":
      return ["boolean"];
    case "Symbol":
    case "UniqueSymbol":
      return ["symbol"];
    case "BigInt":
      return ["bigint"];
    case "Arrays":
      return ["array"];
    case "ObjectKeyword":
      return ["object", "array", "function"];
    case "Objects":
      return ast.propertySignatures.length || ast.indexSignatures.length ? ["object"] : ["string", "number", "boolean", "symbol", "bigint", "object", "array", "function"];
    case "Enum":
      return Array.from(new Set(ast.enums.map(([, v]) => typeof v)));
    case "Literal":
      return [typeof ast.literal];
    case "Union":
      return Array.from(new Set(ast.types.flatMap(getCandidateTypes)));
    default:
      return ["null", "undefined", "string", "number", "boolean", "symbol", "bigint", "object", "array", "function"];
  }
}
function collectSentinels(ast) {
  switch (ast._tag) {
    default:
      return [];
    case "Declaration": {
      const s = ast.annotations?.[SENTINELS_ANNOTATION_KEY];
      return Array.isArray(s) ? s : [];
    }
    case "Objects":
      return ast.propertySignatures.flatMap((ps) => {
        const type = ps.type;
        if (!isOptional(type)) {
          if (isLiteral(type)) {
            return [{
              key: ps.name,
              literal: type.literal
            }];
          }
          if (isUniqueSymbol(type)) {
            return [{
              key: ps.name,
              literal: type.symbol
            }];
          }
        }
        return [];
      });
    case "Arrays":
      return ast.elements.flatMap((e, i) => {
        if (!isOptional(e)) {
          if (isLiteral(e)) {
            return [{
              key: i,
              literal: e.literal
            }];
          }
          if (isUniqueSymbol(e)) {
            return [{
              key: i,
              literal: e.symbol
            }];
          }
        }
        return [];
      });
    case "Union": {
      if (ast.types.length === 0)
        return [];
      const members = ast.types.map((type) => collectSentinels(toCandidate(type)));
      return members[0].filter((s) => members.every((sentinels) => sentinels.some((o) => o.key === s.key && o.literal === s.literal)));
    }
    case "Suspend":
      return collectSentinels(ast.thunk());
  }
}
var candidateIndexCache = /* @__PURE__ */ new WeakMap;
var emptyCandidates = /* @__PURE__ */ Object.freeze([]);
var getRuntimeType = (input) => input === null ? "null" : Array.isArray(input) ? "array" : typeof input;
var objectPrototypeKeys = /* @__PURE__ */ new Set(Reflect.ownKeys(Object.prototype)).add("__proto__");
var requiresOwnProperty = (key) => objectPrototypeKeys.has(typeof key === "number" ? globalThis.String(key) : key);
var hasPropertySignature = (input, key) => Object.hasOwn(input, key) || key in input && !requiresOwnProperty(key);
function getCandidateIndex(types) {
  let index = candidateIndexCache.get(types);
  if (index)
    return index;
  let bySentinel;
  let sentinelCandidateCount = 0;
  let otherwise;
  let literalCandidates;
  let onlyLiterals = true;
  const literalOf = [];
  for (let i = 0;i < types.length; i++) {
    const a = types[i];
    const encoded = toCandidate(a);
    if (isNever2(encoded))
      continue;
    if (isLiteral(encoded) || isUniqueSymbol(encoded)) {
      literalCandidates ??= new Map;
      const literal = isLiteral(encoded) ? encoded.literal : encoded.symbol;
      literalOf[i] = literal;
      let arr = literalCandidates.get(literal);
      if (!arr)
        literalCandidates.set(literal, arr = []);
      arr.push(i);
    } else {
      onlyLiterals = false;
    }
    const sentinels = collectSentinels(encoded);
    if (sentinels.length) {
      bySentinel ??= new Map;
      sentinelCandidateCount++;
      for (const {
        key,
        literal
      } of sentinels) {
        let entry = bySentinel.get(key);
        if (!entry)
          bySentinel.set(key, entry = [new Map, new Set]);
        entry[1].add(i);
        let indexes = entry[0].get(literal);
        if (!indexes)
          entry[0].set(literal, indexes = new Set);
        indexes.add(i);
      }
    } else {
      otherwise ??= {};
      const candidateTypes = getCandidateTypes(encoded);
      for (const t of candidateTypes)
        (otherwise[t] ??= []).push(i);
    }
  }
  const fallbacks = {};
  const getFallback = (type) => fallbacks[type] ??= Object.freeze(otherwise?.[type] ?? emptyCandidates);
  if (onlyLiterals && literalCandidates) {
    literalCandidates.forEach(Object.freeze);
    index = (input) => literalCandidates.get(input) ?? emptyCandidates;
  } else if (bySentinel?.size === 1 && !otherwise) {
    const [key, [byValue]] = bySentinel.entries().next().value;
    const candidates = new Map;
    for (const [literal, indexes] of byValue) {
      candidates.set(literal, Object.freeze(Array.from(indexes)));
    }
    const all = Object.freeze(types.map((_, i) => i));
    index = (input, isConstructor) => {
      if (isObjectKeyword(input)) {
        const value = hasPropertySignature(input, key) ? input[key] : undefined;
        if (value !== undefined)
          return candidates.get(value) ?? emptyCandidates;
        if (isConstructor)
          return all;
      }
      return emptyCandidates;
    };
  } else if (bySentinel) {
    let commonSentinel;
    for (const entry of bySentinel) {
      if ((!commonSentinel || entry[1][0].size > commonSentinel[1][0].size) && entry[1][1].size === sentinelCandidateCount) {
        commonSentinel = entry;
      }
    }
    index = (input, isConstructor) => {
      const runtimeType = getRuntimeType(input);
      if (!isObjectKeyword(input))
        return getFallback(runtimeType);
      const selected = new Set(otherwise?.[runtimeType]);
      let directKey;
      if (commonSentinel) {
        const [key, [byValue]] = commonSentinel;
        const hasKey = hasPropertySignature(input, key);
        const value = hasKey ? input[key] : undefined;
        if (hasKey && (!isConstructor || value !== undefined)) {
          const match = byValue.get(value);
          if (!match)
            return getFallback(runtimeType);
          for (const i of match)
            selected.add(i);
          directKey = key;
        }
      }
      if (directKey === undefined) {
        for (const [key, [byValue, all]] of bySentinel) {
          const hasKey = hasPropertySignature(input, key);
          const value = hasKey ? input[key] : undefined;
          if (hasKey && (!isConstructor || value !== undefined)) {
            const match = byValue.get(value);
            if (match) {
              for (const i of match)
                selected.add(i);
            }
          } else if (isConstructor) {
            for (const i of all)
              selected.add(i);
          }
        }
      }
      for (const [key, [byValue, all]] of bySentinel) {
        if (key === directKey)
          continue;
        const hasKey = hasPropertySignature(input, key);
        const value = hasKey ? input[key] : undefined;
        if (hasKey && (!isConstructor || value !== undefined)) {
          const match = byValue.get(value);
          for (const i of selected) {
            if (all.has(i) && !match?.has(i))
              selected.delete(i);
          }
        }
      }
      return Array.from(selected).sort((a, b) => a - b);
    };
  } else {
    index = (input) => {
      const fallback = getFallback(getRuntimeType(input));
      return literalCandidates ? fallback.filter((i) => literalOf[i] === undefined || literalOf[i] === input) : fallback;
    };
  }
  candidateIndexCache.set(types, index);
  return index;
}
var Union = class extends ASTNodeImpl {
  _tag = "Union";
  types;
  options;
  encodingChecks;
  constructor(types, options, annotations, checks, encoding, context, encodingChecks) {
    super(annotations, checks, encoding, context);
    this.types = types;
    this.options = options;
    this.encodingChecks = encodingChecks;
  }
  getParser(compile, compileField) {
    const ast = this;
    const isConstructor = compileField !== undefined;
    const parsers = [];
    const parser = (i) => parsers[i] ??= compile(ast.types[i]);
    let index;
    return (input, options) => {
      if (input === missing) {
        return missingExit;
      }
      const candidates = (index ??= getCandidateIndex(ast.types))(input, isConstructor);
      if (candidates.length === 0) {
        return fail6(new AnyOf(ast, [], input, options));
      }
      if (candidates.length === 1) {
        const result = parser(candidates[0])(input, options);
        if (result._tag === "Success")
          return result;
        return effectIsExit(result) ? failSingleUnionCandidate(ast, result.cause, input, options) : catchSingleUnionCandidate(ast, result, input, options);
      }
      return parseUnionCandidates(ast, parser, candidates, input, options);
    };
  }
  recur(recur) {
    const types = mapOrSame(this.types, recur);
    return types === this.types ? this : copy(this, {
      types,
      encoding: undefined
    });
  }
  flip(recur) {
    return flipChecks(this.recur(recur));
  }
  matchPart(s, options) {
    for (const type of this.types) {
      const out = type.matchPart(s, options);
      if (out !== undefined)
        return out;
    }
    return;
  }
  getExpected(getExpected) {
    const expected = this.annotations?.expected;
    if (typeof expected === "string")
      return expected;
    if (this.types.length === 0)
      return "never";
    const types = this.types.map((type) => {
      const encoded = toEncoded(type);
      switch (encoded._tag) {
        case "Arrays": {
          const literals = encoded.elements.filter(isLiteral);
          if (literals.length > 0) {
            return `${formatIsMutable(encoded.isMutable)}[ ${literals.map((e) => getExpected(e) + formatIsOptional(e.context?.isOptional)).join(", ")}, ... ]`;
          }
          break;
        }
        case "Objects": {
          const literals = encoded.propertySignatures.filter((ps) => isLiteral(ps.type));
          if (literals.length > 0) {
            return `{ ${literals.map((ps) => `${formatIsMutable(ps.type.context?.isMutable)}${formatPropertyKey(ps.name)}${formatIsOptional(ps.type.context?.isOptional)}: ${getExpected(ps.type)}`).join(", ")}, ... }`;
          }
          break;
        }
      }
      return getExpected(encoded);
    });
    return Array.from(new Set(types)).join(" | ");
  }
};
function failSingleUnionCandidate(ast, cause, input, options) {
  const issue = getSchemaIssue(cause);
  if (!issue)
    return failCause2(cause);
  return fail5(new AnyOf(ast, [issue], input, options));
}
function catchSingleUnionCandidate(ast, result, input, options) {
  return catchCause2(result, (cause) => failSingleUnionCandidate(ast, cause, input, options));
}
function parseUnionCandidates(ast, parser, candidates, input, options) {
  const state = {
    ast,
    parser,
    input,
    out: undefined,
    successes: ast.options?.mode === "oneOf" ? [] : undefined,
    issues: undefined,
    options
  };
  const eff = parseUnion(state, candidates);
  if (!eff) {
    if (state.out)
      return state.out;
    return fail6(new AnyOf(ast, state.issues ?? [], input, options));
  }
  if (effectIsExit(eff))
    return resumeUnion(eff, state);
  let first = true;
  return suspend2(() => {
    if (!first)
      return parseUnionCandidates(ast, parser, candidates, input, options);
    first = false;
    return resumeUnion(eff, state);
  });
}
function resumeUnion(eff, state) {
  return flatMapEager2(eff, (_) => {
    if (state.out)
      return isSameExit(state.out) ? succeed5(state.input) : state.out;
    return fail6(new AnyOf(state.ast, state.issues ?? [], state.input, state.options));
  });
}
var parseUnion = /* @__PURE__ */ iterateEager()({
  onItem(s, i) {
    return s.parser(i)(s.input, s.options);
  },
  step(s, i, exit) {
    if (exit._tag === "Failure") {
      const issue = getSchemaIssue(exit.cause);
      if (issue === undefined) {
        return exit;
      }
      if (s.issues)
        s.issues.push(issue);
      else
        s.issues = [issue];
    } else {
      if (s.out && s.successes) {
        s.successes.push(s.ast.types[i]);
        return fail5(new OneOf(s.ast, s.successes, s.input, s.options));
      }
      s.out = exit;
      if (s.successes) {
        s.successes.push(s.ast.types[i]);
      } else {
        return void_2;
      }
    }
  }
});
var nonFiniteLiterals = /* @__PURE__ */ new Union([/* @__PURE__ */ new Literal("Infinity"), /* @__PURE__ */ new Literal("-Infinity"), /* @__PURE__ */ new Literal("NaN")]);
function formatIsMutable(isMutable) {
  return isMutable ? "" : "readonly ";
}
function formatIsOptional(isOptional) {
  return isOptional ? "?" : "";
}
function memoizeThunk(thunk) {
  let ast;
  return () => ast ??= thunk();
}
var Filter2 = class extends Class {
  _tag = "Filter";
  run;
  annotations;
  aborted;
  constructor(run, annotations = undefined, aborted = false) {
    super();
    this.run = run;
    this.annotations = annotations;
    this.aborted = aborted;
  }
  annotate(annotations) {
    return new Filter2(this.run, {
      ...this.annotations,
      ...annotations
    }, this.aborted);
  }
  abort() {
    return new Filter2(this.run, this.annotations, true);
  }
  and(other, annotations) {
    return new FilterGroup([this, other], annotations);
  }
};
var FilterGroup = class extends Class {
  _tag = "FilterGroup";
  checks;
  annotations;
  constructor(checks, annotations = undefined) {
    super();
    this.checks = checks;
    this.annotations = annotations;
  }
  annotate(annotations) {
    return new FilterGroup(this.checks, {
      ...this.annotations,
      ...annotations
    });
  }
  and(other, annotations) {
    return new FilterGroup([this, other], annotations);
  }
};
function makeFilter(filter, annotations, aborted = false) {
  return new Filter2((input, ast, options) => normalizeFilterOutput(ast, filter(input, ast, options), input, options), annotations, aborted);
}
function isFinite2(annotations) {
  return makeFilter((n) => globalThis.Number.isFinite(n), {
    expected: "a finite number",
    representation: {
      id: "effect/schema/isFinite",
      payload: null
    },
    toJsonSchema: () => ({
      type: "number"
    }),
    arbitraryConstraint: {
      number: "finite"
    },
    ...annotations
  });
}
var finite = /* @__PURE__ */ appendChecks(number2, [/* @__PURE__ */ isFinite2()]);
var numberToJson = /* @__PURE__ */ new Link(/* @__PURE__ */ new Union([finite, nonFiniteLiterals]), /* @__PURE__ */ new Transformation(/* @__PURE__ */ Number3(), /* @__PURE__ */ transform((n) => globalThis.Number.isFinite(n) ? n : globalThis.String(n))));
function isPattern(regExp, annotations) {
  const copy = new globalThis.RegExp(regExp);
  const payload = {
    source: copy.source,
    flags: copy.flags
  };
  return makeFilter((s) => {
    copy.lastIndex = 0;
    return copy.test(s);
  }, {
    expected: `a string matching the RegExp ${payload.source}`,
    representation: {
      id: "effect/schema/isPattern",
      payload
    },
    toJsonSchema: () => [{}, true],
    arbitraryConstraint: {
      patterns: [payload]
    },
    ...annotations
  });
}
var bodyOwners = /* @__PURE__ */ new WeakMap;
function copy(ast, changes) {
  return Object.assign(Object.create(Object.getPrototypeOf(ast)), ast, changes);
}
function copyBody(ast, changes) {
  const out = copy(ast, changes);
  bodyOwners.set(out, getContextOwner(ast));
  return out;
}
function getContextOwner(ast) {
  const existing = bodyOwners.get(ast);
  if (existing !== undefined)
    return existing;
  if (ast.encoding === undefined)
    return ast;
  const owner = copy(ast, {
    encoding: undefined
  });
  bodyOwners.set(ast, owner);
  return owner;
}
function replaceEncoding(ast, encoding) {
  return ast.encoding === encoding ? ast : copyBody(ast, {
    encoding
  });
}
function replaceContext(ast, context) {
  if (ast.context === context) {
    return ast;
  }
  const owner = getContextOwner(ast);
  if (owner.context === context && owner.encoding === ast.encoding) {
    return owner;
  }
  return copyBody(ast, {
    context
  });
}
function getLastEncoding(ast) {
  return ast.encoding ? getLastEncoding(ast.encoding[ast.encoding.length - 1].to) : ast;
}
function annotate(ast, annotations) {
  if (ast.checks) {
    return replaceChecks(ast, mapLast(ast.checks, (check) => check.annotate(annotations)));
  }
  return copy(ast, {
    annotations: {
      ...ast.annotations,
      ...annotations
    }
  });
}
function replaceChecks(ast, checks) {
  if (ast._tag === "Suspend" && checks) {
    throw new Error("Cannot add checks to Suspend");
  }
  if (ast.checks === checks) {
    return ast;
  }
  return copy(ast, {
    checks
  });
}
function appendChecks(ast, checks) {
  return replaceChecks(ast, combineChecks(ast.checks, checks));
}
function mapLink(link, f) {
  const to = f(link.to);
  return to === link.to ? link : new Link(to, link.transformation);
}
function mapLast(items, f) {
  const last = items[items.length - 1];
  const out = f(last);
  if (last === out)
    return items;
  const copy = [...items];
  copy[copy.length - 1] = out;
  return copy;
}
function updateLastLink(encoding, f) {
  return mapLast(encoding, (link) => mapLink(link, f));
}
function applyToLastLink(f) {
  return (ast) => ast.encoding ? replaceEncoding(ast, updateLastLink(ast.encoding, f)) : ast;
}
function applyToSelfOrLastLinkEncodingIdempotent(f, options) {
  function out(ast) {
    if (ast.encoding) {
      const last = ast.encoding[ast.encoding.length - 1];
      return options?.stopAt?.(last) ? ast : replaceEncoding(ast, updateLastLink(ast.encoding, out));
    }
    return f(ast);
  }
  return memoizeIdempotent(out);
}
function appendTransformation(from, transformation, to) {
  const link = new Link(from, transformation);
  return replaceEncoding(to, to.encoding ? [...to.encoding, link] : [link]);
}
function mapOrSame(as, f) {
  let out;
  for (let i = 0;i < as.length; i++) {
    const a = as[i];
    const fa = f(a);
    if (out) {
      out[i] = fa;
    } else if (fa !== a) {
      out = new Array(as.length);
      for (let j = 0;j < i; j++) {
        out[j] = as[j];
      }
      out[i] = fa;
    }
  }
  return out ?? as;
}
function updateContext2(ast, optional = isOptional(ast), mutable = isMutable(ast), constructorDefault = ast.context?.constructorDefault, annotations = ast.context?.annotations) {
  return replaceContext(ast, new Context(optional, mutable, constructorDefault, annotations));
}
function setContextFlag(key) {
  const optional = key === "isOptional" ? true : undefined;
  const mutable = key === "isMutable" ? true : undefined;
  const set = memoizeIdempotent((ast) => last(ast.context?.[key] ? ast : updateContext2(ast, optional, mutable)));
  const last = applyToLastLink(set);
  return set;
}
function annotateKey(ast, annotations) {
  return updateContext2(ast, undefined, undefined, undefined, ast.context ? {
    ...ast.context.annotations,
    ...annotations
  } : annotations);
}
var optionalKey = /* @__PURE__ */ setContextFlag("isOptional");
var optional = /* @__PURE__ */ memoize((ast) => optionalKey(new Union([ast, undefined_2])));
function withConstructorDefault(ast, defaultValue) {
  return updateContext2(ast, undefined, undefined, defaultValue);
}
function decodeTo(from, to, transformation) {
  return appendTransformation(from, transformation, to);
}
function isOptional(ast) {
  return ast.context?.isOptional ?? false;
}
function isMutable(ast) {
  return ast.context?.isMutable ?? false;
}
function isStructuralCheck(check) {
  return check.annotations?.[STRUCTURAL_ANNOTATION_KEY] === true || check._tag === "FilterGroup" && check.checks.every(isStructuralCheck);
}
function extractStructuralChecks(checks) {
  function extract(check) {
    if (isStructuralCheck(check))
      return [check];
    return check._tag === "FilterGroup" ? check.checks.flatMap(extract) : [];
  }
  const out = checks.flatMap(extract);
  return isArrayNonEmpty2(out) ? out : undefined;
}
function everyNode(root, predicate, proven) {
  const nodes = new Set([root]);
  for (const ast of nodes) {
    if (proven?.has(ast))
      continue;
    if (!predicate(ast))
      return false;
    if (!isSuspend(ast) && "recur" in ast)
      ast.recur(visit);
  }
  if (proven) {
    for (const ast of nodes) {
      proven.add(ast);
    }
  }
  return true;
  function visit(child) {
    nodes.add(child);
    return child;
  }
}
var preservesShape = /* @__PURE__ */ new WeakSet;
function projectChecks(ast, checks) {
  const structural = isArrays(ast) || isObjects(ast) || isDeclaration(ast) && ast.typeParameters.length > 0;
  if (structural && checks.every(isStructuralCheck) || everyNode(ast, (node) => !node.encoding && !isSuspend(node), preservesShape)) {
    return checks;
  }
  if (structural)
    return extractStructuralChecks(checks);
}
function hasDirectionalParser(ast) {
  return isDeclaration(ast) && ast.encodingRun !== undefined && ast.encodingRun !== ast.run;
}
function canReuse(root, edge) {
  function same(ast) {
    if (isSuspend(ast))
      return ast.thunk === edge;
    return !hasDirectionalParser(ast) && !(("encodingChecks" in ast) && ast.checks && projectChecks(ast, ast.checks) !== ast.checks);
  }
  return everyNode(root, same);
}
var types = /* @__PURE__ */ new WeakMap;
var reversed = /* @__PURE__ */ new WeakMap;
var encoded = /* @__PURE__ */ new WeakSet;
var reprojected = /* @__PURE__ */ new WeakSet;
var flippedFrom = /* @__PURE__ */ new WeakMap;
var flippedThunks = /* @__PURE__ */ new WeakMap;
var toType = (ast) => flippedFrom.has(ast) ? toFlippedType(ast) : stripEncoding(ast);
var toFlippedType = /* @__PURE__ */ memoize((ast) => {
  const source = flippedFrom.get(ast);
  if (source && encoded.has(source))
    return source;
  const out = stripEncoding(ast);
  if (source)
    encoded.add(out);
  return out;
});
function stripEncoding(ast) {
  const cached = types.get(ast);
  if (cached)
    return cached;
  const source = flippedFrom.get(ast);
  const wasProjected = source && types.get(source) === source;
  const out = source && reversed.get(source) || projectType(ast);
  if (wasProjected)
    reversed.set(source, out);
  types.set(ast, out);
  if (out !== ast)
    types.set(out, out);
  return out;
}
function projectOwner(ast, project) {
  const owner = getContextOwner(ast);
  if (owner !== ast) {
    const out = project(owner);
    return out === owner && !ast.encoding ? ast : replaceContext(out, ast.context);
  }
}
function projectType(ast) {
  const owned = projectOwner(ast, stripEncoding);
  if (owned)
    return owned;
  if (isSuspend(ast))
    return flippedThunks.get(ast.thunk)?.project(ast) ?? ast.recur(stripEncoding);
  const type = "recur" in ast ? ast.recur(stripEncoding) : ast;
  if ("encodingChecks" in type && type.encodingChecks) {
    return copy(type, {
      encodingChecks: undefined,
      checks: combineChecks(projectChecks(ast, type.encodingChecks), type.checks)
    });
  }
  return type === ast && hasDirectionalParser(type) && flippedFrom.has(ast) ? copy(type, {}) : type;
}
var toEncoded = (ast) => toType(flip2(ast));
function flipEncoding(ast, encoding) {
  let from = replaceEncoding(ast, undefined);
  const reversed = encoding.map((link) => {
    const out = new Link(flip2(from), link.transformation.flip());
    from = link.to;
    return out;
  }).reverse();
  const to = flip2(from);
  return replaceEncoding(to, to.encoding ? [...to.encoding, ...reversed] : reversed);
}
var flip2 = /* @__PURE__ */ memoize((ast) => {
  const out = flipAST(ast);
  if (out !== ast)
    flippedFrom.set(out, ast);
  return out;
});
function flipAST(ast) {
  if (ast.encoding) {
    return flipEncoding(ast, ast.encoding);
  }
  const owned = projectOwner(ast, flip2);
  if (owned)
    return owned;
  if (isSuspend(ast)) {
    const previous = flippedThunks.get(ast.thunk);
    if (previous)
      return copy(ast, {
        thunk: previous.source.thunk
      });
    const flipped = ast.recur(flip2);
    flippedThunks.set(flipped.thunk, {
      source: ast,
      project(node) {
        const thunk = memoizeThunk(() => reverseBody(ast.thunk(), thunk));
        return copy(node, {
          thunk
        });
      }
    });
    return flipped;
  }
  return "flip" in ast ? ast.flip(flip2) : ast;
}
function reverseBody(body, edge) {
  if (types.get(body) !== body)
    return stripEncoding(flip2(body));
  const existing = reversed.get(body);
  if (existing)
    return existing;
  if (canReuse(body, edge)) {
    reversed.set(body, body);
    return body;
  }
  const out = stripEncoding(flip2(body));
  if (reprojected.has(body) && !reversed.has(out))
    reversed.set(out, body);
  reprojected.add(out);
  return out;
}
function fromConst(ast, value) {
  const succeed = value === 0 ? sameExit : succeed6(value);
  return (input, options) => {
    if (input === missing)
      return missingExit;
    if (input === value)
      return succeed;
    return fail6(new InvalidType(ast, input, options));
  };
}
var refinements = /* @__PURE__ */ new WeakMap;
function fromRefinement(ast, refinement) {
  const parser = (input, options) => {
    if (input === missing)
      return missingExit;
    if (refinement(input))
      return sameExit;
    return fail6(new InvalidType(ast, input, options));
  };
  refinements.set(parser, refinement);
  return parser;
}
var templateNumberPrefix = /* @__PURE__ */ new globalThis.RegExp(FINITE_PATTERN, "y");
var parameterFromPropertyKey = /* @__PURE__ */ applyToSelfOrLastLinkEncodingIdempotent((ast) => {
  switch (ast._tag) {
    default:
      return ast;
    case "Number":
      return ast.toCodecStringTree();
    case "Union":
      return ast.recur(parameterFromPropertyKey);
  }
});
var isStringFiniteRegExp = /* @__PURE__ */ new globalThis.RegExp(`^${FINITE_PATTERN}$`);
var isStringNumberRegExp = /* @__PURE__ */ new globalThis.RegExp(`^(?:${FINITE_PATTERN}|Infinity|-Infinity|NaN)$`);
function isStringFinite(annotations) {
  return isPattern(isStringFiniteRegExp, {
    expected: "a string representing a finite number",
    representation: {
      id: "effect/schema/isStringFinite",
      payload: null
    },
    toJsonSchema: () => ({
      pattern: isStringFiniteRegExp.source
    }),
    ...annotations
  });
}
var finiteString = /* @__PURE__ */ appendChecks(string2, [/* @__PURE__ */ isStringFinite()]);
var finiteToString = /* @__PURE__ */ new Link(finiteString, numberFromString);
var numberToString = /* @__PURE__ */ new Link(/* @__PURE__ */ new Union([finiteString, nonFiniteLiterals]), numberFromString);
var BIGINT_PATTERN = "-?\\d+";
var isStringBigIntRegExp = /* @__PURE__ */ new globalThis.RegExp(`^${BIGINT_PATTERN}$`);
var REGEXP_PATTERN = "Symbol\\(([\\s\\S]*)\\)";
var isStringSymbolRegExp = /* @__PURE__ */ new globalThis.RegExp(`^${REGEXP_PATTERN}$`);
function collectIssues(checks, value, issues, ast, options) {
  for (let i = 0;i < checks.length; i++) {
    const check = checks[i];
    if (check._tag === "FilterGroup") {
      issues = collectIssues(check.checks, value, issues, ast, options);
      if (issues && (options.errors !== "all" || issues[issues.length - 1].filter.aborted)) {
        return issues;
      }
    } else {
      const issue = check.run(value, ast, options);
      if (issue) {
        const filter = new Filter(check, issue, value, options);
        if (issues)
          issues.push(filter);
        else
          issues = [filter];
        if (options.errors !== "all" || check.aborted) {
          return issues;
        }
      }
    }
  }
  return issues;
}
function getConstructorDescriptor(ast) {
  if (!isDeclaration(ast))
    return;
  const getDescriptor = ast.annotations?.[CONSTRUCTOR_ANNOTATION_KEY];
  return isFunction(getDescriptor) ? getDescriptor(ast.typeParameters) : undefined;
}

// node_modules/effect/dist/internal/schema/interpreter.js
var flatMapTransformation = (result, current, f) => isSameExit(result) ? f(current) : flatMapEager2(result, f);
function compileTransformation(transformation) {
  const apply = compileTransformationUnsafe(transformation);
  return (result, current, options) => {
    try {
      return apply(result, current, options);
    } catch (error) {
      return die3(error);
    }
  };
}
function compileTransformationUnsafe(transformation) {
  if (transformation._tag === "Middleware") {
    return (result, current, options) => {
      const transformed = isSameExit(result) ? transformation.decode(succeed6(toOption(current)), options) : transformation.decode(mapEager2(result, toOption), options);
      return fromOptionalEffect(transformed);
    };
  }
  const getter = transformation.decode;
  switch (getter._tag) {
    case "Passthrough":
      return (result, current) => isSameExit(result) ? succeed6(current) : result;
    case "Transform": {
      const transform = (value) => value === missing ? missingExit : succeed6(getter.transform(value));
      return (result, current) => flatMapTransformation(result, current, transform);
    }
    case "TransformOptional": {
      const transform = (value) => fromOptionExit(getter.transform(toOption(value)));
      return (result, current) => flatMapTransformation(result, current, transform);
    }
    case "TransformEffect":
      return (result, current, options) => flatMapTransformation(result, current, (value) => value === missing ? missingExit : getter.transform(value, options));
    case "TransformOptionalEffect":
      return (result, current, options) => flatMapTransformation(result, current, (value) => fromOptionalEffect(getter.transform(toOption(value), options)));
  }
}
var fromOptionalEffect = (effect) => flatMapEager2(effect, fromOptionExit);
var wrapEncoding = (ast, input, options, effect) => catchCause2(effect, (cause) => failCauseSync2(() => map3(cause, (issue) => new Encoding(ast, issue, input, options))));
function makeConstructorParser(descriptor, compile) {
  const transform = compileTransformation(descriptor.link.transformation);
  let sourceParser;
  return (input, options) => {
    if (input === missing)
      return missingExit;
    if (descriptor.isConstructed(input))
      return sameExit;
    const result = (sourceParser ??= compile(descriptor.link.to))(input, options);
    return transform(result, input, options);
  };
}
function withDefault(ast, parser) {
  const defaultValue = ast.context.constructorDefault;
  return (input, options) => {
    if (input !== missing && input !== undefined)
      return parser(input, options);
    const result = defaultValue;
    if (effectIsExit(result) && result._tag === "Success") {
      const local = parser(result[args], options);
      return isSameExit(local) ? result : local;
    }
    return flatMapEager2(wrapEncoding(ast, input, options, result), (value) => {
      const local = parser(value, options);
      return isSameExit(local) ? succeed6(value) : local;
    });
  };
}
function compileField(ast, compile) {
  const parser = compile(ast);
  return ast.context?.constructorDefault === undefined ? parser : withDefault(ast, parser);
}
function compile(ast, compile, compileField, base, specialize) {
  if (ast._tag === "Declaration") {
    for (const parameter of ast.typeParameters)
      compile(parameter);
  }
  const descriptor = compileField ? getConstructorDescriptor(ast) : undefined;
  const parser = descriptor ? makeConstructorParser(descriptor, compile) : base ?? ast.getParser(compile, compileField);
  const checks = ast.checks;
  const links = ast.encoding;
  const transformations = links?.map((link) => compileTransformation(link.transformation));
  const encodingChecks = ast.encodingChecks;
  if (!links && !checks && !encodingChecks) {
    return parser;
  }
  let encodingParsers;
  const parseChecks = (input, options) => {
    let result = parser(input, options);
    try {
      if (encodingChecks && !options.disableChecks) {
        if (effectIsExit(result)) {
          if (result._tag === "Success") {
            const output = isSameExit(result) ? input : result[args];
            if (input !== missing && output !== missing) {
              const issues = collectIssues(encodingChecks, input, undefined, ast, options);
              if (issues) {
                result = fail6(new Composite(ast, issues, input, options));
              }
            }
          }
        } else {
          result = flatMap2(result, (value) => {
            if (input !== missing && value !== missing) {
              const issues = collectIssues(encodingChecks, input, undefined, ast, options);
              if (issues) {
                return fail6(new Composite(ast, issues, input, options));
              }
            }
            return succeed5(value);
          });
        }
      }
      if (checks && !options.disableChecks) {
        if (effectIsExit(result)) {
          if (result._tag === "Success") {
            const value = isSameExit(result) ? input : result[args];
            if (value === missing)
              return result;
            const issues = collectIssues(checks, value, undefined, ast, options);
            if (issues) {
              result = fail6(new Composite(ast, issues, value, options));
            }
          }
        } else {
          result = flatMap2(result, (value) => {
            if (value !== missing) {
              const issues = collectIssues(checks, value, undefined, ast, options);
              if (issues) {
                return fail6(new Composite(ast, issues, value, options));
              }
            }
            return succeed5(value);
          });
        }
      }
      return result;
    } catch (error) {
      return die3(error);
    }
  };
  const parseLocal = specialize === undefined ? parseChecks : specialize(parseChecks);
  if (!links) {
    return parseLocal;
  }
  return (input, options) => {
    const parsers = encodingParsers ??= links.map((link) => compile(link.to));
    let current = input;
    let result = parsers[parsers.length - 1](input, options);
    for (let i = links.length - 1;i >= 0; i--) {
      result = transformations[i](result, current, options);
      if (i !== 0) {
        const next = parsers[i - 1];
        if (result._tag === "Success") {
          current = result[args];
          result = next(current, options);
        } else {
          result = flatMapEager2(result, (value) => {
            const nextResult = next(value, options);
            return isSameExit(nextResult) ? succeed6(value) : nextResult;
          });
        }
      }
    }
    if (result._tag === "Success") {
      const value = result[args];
      const local = parseLocal(value, options);
      return isSameExit(local) ? result : local;
    }
    result = wrapEncoding(ast, input, options, result);
    return flatMapEager2(result, (value) => {
      const local = parseLocal(value, options);
      return isSameExit(local) ? succeed6(value) : local;
    });
  };
}

// node_modules/effect/dist/internal/schema/compilerRegistry.js
var invalid3 = /* @__PURE__ */ Symbol();
var cache = /* @__PURE__ */ new WeakMap;
var compiler;
var compilerAdaptersEnabled = false;
var decodeChild = (ast) => compilerAdaptersEnabled ? lazyParser(resolve6, ast, "parser") : resolve6(ast).parser;
var makeChild = (ast) => compilerAdaptersEnabled ? lazyParser(resolve6, ast, "makeEffect") : resolve6(ast).makeEffect;
var makeField = (ast) => compileField(ast, makeChild);

class InterpretedEntry {
  ast;
  constructor(ast) {
    this.ast = ast;
  }
  get decodeEffect() {
    return this.cachedDecodeEffect ??= compile(this.ast, decodeChild);
  }
  get parser() {
    return this.decodeEffect;
  }
  get makeEffect() {
    return this.cachedMakeEffect ??= compile(this.ast, makeChild, makeField);
  }
}

class CompilerEntry extends InterpretedEntry {
  compiled;
  resolve;
  constructor(ast, compiled, resolve) {
    super(ast);
    this.compiled = compiled;
    this.resolve = resolve;
  }
  save(key, value) {
    Object.defineProperty(this, key, {
      value
    });
    return value;
  }
  operation(key) {
    const compiled = this.compiled;
    return typeof compiled === "function" ? compiled(this.ast, this.resolve, key) : compiled?.[key];
  }
  get is() {
    return this.save("is", this.operation("is"));
  }
  get decode() {
    return this.save("decode", this.operation("decode"));
  }
  get make() {
    return this.save("make", this.operation("make"));
  }
  get compiledMakeEffect() {
    return this.save("compiledMakeEffect", this.operation("makeEffect"));
  }
  get decodeEffect() {
    return this.save("decodeEffect", this.operation("decodeEffect") ?? compile(this.ast, (ast) => lazyParser(this.resolve, ast, "parser")));
  }
  get parser() {
    const decode = this.decode;
    return decode === undefined ? this.decodeEffect : this.save("parser", withDecode(decode, () => this.decodeEffect));
  }
  get makeEffect() {
    const makeEffect = this.compiledMakeEffect;
    if (makeEffect !== undefined)
      return this.save("makeEffect", makeEffect);
    const child = (ast) => lazyParser(this.resolve, ast, "makeEffect");
    return this.save("makeEffect", compile(this.ast, child, (ast) => compileField(ast, child)));
  }
}
function withDecode(fastDecode, decodeEffect) {
  let detailed;
  return (input, options) => {
    if (input !== missing) {
      try {
        const value = fastDecode(input, options);
        if (value !== invalid3)
          return value === input ? sameExit : succeed6(value);
      } catch (error) {
        return die3(error);
      }
    }
    return (detailed ??= decodeEffect())(input, options);
  };
}
function lazyParser(resolve, ast, operation) {
  const entry = resolve(ast);
  if (entry.compiled === undefined || Object.hasOwn(entry, operation)) {
    return entry[operation];
  }
  let parser;
  return (input, options) => (parser ??= entry[operation])(input, options);
}
function resolve6(ast) {
  const cached = cache.get(ast);
  if (cached !== undefined)
    return cached;
  const entry = compiler === undefined ? new InterpretedEntry(ast) : new CompilerEntry(ast, compiler(ast, resolve6), resolve6);
  cache.set(ast, entry);
  return entry;
}

// node_modules/effect/dist/SchemaParser.js
function makeEffect(schema) {
  const ast = schema.ast;
  let entry;
  return (input, options) => constructEffect(entry ??= resolve6(toType(ast)), input, constructorParseOptions(options));
}
function makeOption(schema) {
  const parser = makeEffect(schema);
  return (input, options) => exitToOption(runSyncExit2(parser(input, options)));
}
function make6(schema) {
  return makeConstructorSync(toType(schema.ast));
}
function decodeUnknownEffect(schema, options) {
  const parser = run(schema.ast);
  return withParseOptions(parser, options);
}
function decodeUnknownExit(schema, options) {
  return asExit(decodeUnknownEffect(schema, options));
}
function decodeUnknownOption(schema, options) {
  return asOption(decodeUnknownEffect(schema, options));
}
function withParseOptions(parse, options) {
  return options === undefined ? parse : (input, overrides) => parse(input, overrides ? {
    ...options,
    ...overrides
  } : options);
}
var getValue = (value) => {
  if (value === missing) {
    return fail6(new InvalidValue);
  }
  return succeed5(value);
};
function run(ast) {
  return runWithCompiler(normalCompiler, ast);
}
function parserResult(result, input) {
  if (isSameExit(result)) {
    return succeed5(input);
  }
  if (!effectIsExit(result)) {
    return flatMapEager2(result, getValue);
  }
  return result[args] === missing ? getValue(missing) : result;
}
function runWithCompiler(compiler, ast) {
  let parser;
  return (input, options) => {
    return parserResult((parser ??= compiler(ast))(input, options ?? defaultParseOptions), input);
  };
}
function asExit(parser) {
  return (input, options) => runSyncExit2(parser(input, options));
}
function asOption(parser) {
  const parserExit = asExit(parser);
  return (input, options) => {
    const exit = parserExit(input, options);
    if (isSuccess3(exit)) {
      return some2(exit.value);
    }
    getSchemaIssueOrThrow(exit.cause, "Option adapter can only return none for schema issues");
    return none2();
  };
}
function exitToOption(exit) {
  if (isSuccess3(exit))
    return some2(exit.value);
  getSchemaIssueOrThrow(exit.cause, "Option adapter can only return none for schema issues");
  return none2();
}
function runSync2(effect, message) {
  const exit = runSyncExit2(effect);
  if (isSuccess3(exit)) {
    return exit.value;
  }
  const issue = getSchemaIssueOrThrow(exit.cause, message);
  throw new Error("Schema validation failed", {
    cause: issue
  });
}
var constructorDefectMessage = "Constructor adapter can only throw schema issues";
function throwConstructorDefect(error) {
  throw new Error(constructorDefectMessage, {
    cause: die2(error)
  });
}
function makeConstructorSync(ast) {
  let entry;
  return (input, options) => constructSync(entry ??= resolve6(ast), input, options);
}
function constructorParseOptions(options) {
  return options?.disableChecks ? {
    ...options.parseOptions,
    disableChecks: true
  } : options?.parseOptions ?? defaultParseOptions;
}
function constructEffect(entry, input, options) {
  return parserResult(entry.makeEffect(input, options), input);
}
function constructSync(entry, input, options) {
  const parseOptions = constructorParseOptions(options);
  const make = compilerAdaptersEnabled ? entry.make : undefined;
  if (make !== undefined && input !== missing) {
    let output;
    try {
      output = make(input, parseOptions);
    } catch (error) {
      throwConstructorDefect(error);
    }
    if (output !== invalid3 && output !== missing)
      return output;
  }
  return runSync2(constructEffect(entry, input, parseOptions), constructorDefectMessage);
}
function makeClassSync(ast, input, options, construct) {
  const entry = resolve6(ast);
  const descriptor = getConstructorDescriptor(ast);
  if (descriptor === undefined || entry.make !== undefined || entry.compiledMakeEffect !== undefined) {
    return constructSync(entry, input, options);
  }
  if (descriptor.isConstructed(input))
    return input;
  const fields = constructSync((entry.resolve ?? resolve6)(descriptor.link.to), input, options);
  try {
    return construct(fields);
  } catch (error) {
    throwConstructorDefect(error);
  }
}
var normalCompiler = (ast) => resolve6(ast).parser;

// node_modules/effect/dist/internal/schema/make.js
var TypeId9 = "~effect/Schema/Schema";
var RebuildOptions = /* @__PURE__ */ Symbol();
var SchemaProto = {
  [TypeId9]: TypeId9,
  get make() {
    const value = make6(this);
    Object.defineProperty(this, "make", {
      value,
      enumerable: true
    });
    return value;
  },
  get makeEffect() {
    const value = makeEffect(this);
    Object.defineProperty(this, "makeEffect", {
      value,
      enumerable: true
    });
    return value;
  },
  get makeOption() {
    const value = makeOption(this);
    Object.defineProperty(this, "makeOption", {
      value,
      enumerable: true
    });
    return value;
  },
  pipe() {
    return pipeArguments(this, arguments);
  },
  annotate(annotations) {
    return this.rebuild(annotate(this.ast, annotations));
  },
  annotateKey(annotations) {
    return this.rebuild(annotateKey(this.ast, annotations));
  },
  check(...checks) {
    return this.rebuild(appendChecks(this.ast, checks));
  },
  rebuild(ast) {
    return make7(ast, this[RebuildOptions]);
  }
};
function make7(ast, options) {
  function Schema() {}
  const self = Object.setPrototypeOf(Schema, SchemaProto);
  if (options && (Object.hasOwn(options, "name") || Object.hasOwn(options, "length") || Object.hasOwn(options, "__proto__"))) {
    Object.defineProperties(self, Object.getOwnPropertyDescriptors({
      ...options
    }));
  } else {
    Object.assign(self, options);
  }
  self[RebuildOptions] = options;
  self.ast = ast;
  return self;
}

// node_modules/effect/dist/Struct.js
var lambda = (f) => f;

// node_modules/effect/dist/internal/schemaError.js
var SchemaErrorTypeId = "~effect/Schema/SchemaError";
function isSchemaError(u) {
  return hasProperty2(u, SchemaErrorTypeId) && u[SchemaErrorTypeId] === SchemaErrorTypeId;
}

// node_modules/effect/dist/Schema.js
var TypeId10 = TypeId9;
function declareConstructor() {
  return (typeParameters, run, annotations) => {
    return make8(new Declaration(typeParameters.map(getAST), (typeParameters) => run(typeParameters.map((ast) => make8(ast))), annotations));
  };
}
function declare(is, annotations) {
  return declareConstructor()([], () => (input, ast, options) => is(input) ? succeed5(input) : fail6(new InvalidType(ast, input, options)), annotations);
}
class SchemaError extends (/* @__PURE__ */ TaggedError2("SchemaError")) {
  [SchemaErrorTypeId] = SchemaErrorTypeId;
  constructor(issue) {
    const stackTraceLimit = getStackTraceLimit();
    setStackTraceLimit(0);
    try {
      super({
        issue
      });
    } finally {
      setStackTraceLimit(stackTraceLimit);
    }
  }
  get message() {
    return defaultFormatter(this.issue);
  }
  toJSON() {
    return {
      _tag: this._tag,
      message: this.message
    };
  }
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
  toString() {
    return `SchemaError(${this.message})`;
  }
}
function isSchemaError2(u) {
  return isSchemaError(u);
}
function fromIssueExit(exit) {
  return isSuccess3(exit) ? exit : failCause2(map3(exit.cause, (issue) => new SchemaError(issue)));
}
function decodeUnknownExit2(schema, options) {
  const parser = decodeUnknownExit(schema, options);
  return (input, options) => {
    return fromIssueExit(parser(input, options));
  };
}
var decodeUnknownOption2 = decodeUnknownOption;
var make8 = make7;
function isSchema(u) {
  return hasProperty2(u, TypeId10) && u[TypeId10] === TypeId10;
}
var optional2 = /* @__PURE__ */ lambda((self) => {
  const schema = UndefinedOr(self);
  return make8(optional(self.ast), {
    schema
  });
});
function Literal2(literal) {
  const out = make8(new Literal(literal), {
    literal,
    transform(to) {
      return out.pipe(decodeTo2(Literal2(to), {
        decode: transform(() => to),
        encode: transform(() => literal)
      }));
    }
  });
  return out;
}
var Unknown2 = /* @__PURE__ */ make8(unknown);
var Null2 = /* @__PURE__ */ make8(null_);
var Undefined2 = /* @__PURE__ */ make8(undefined_2);
var String5 = /* @__PURE__ */ make8(string2);
var Number5 = /* @__PURE__ */ make8(number2);
function makeStruct(ast, fields) {
  return make8(ast, {
    fields,
    mapFields(f, options) {
      const fields = f(this.fields);
      return makeStruct(struct(fields, options?.unsafePreserveChecks ? this.ast.checks : undefined), fields);
    }
  });
}
function Struct(fields) {
  return makeStruct(struct(fields, undefined), fields);
}
var ArraySchema = /* @__PURE__ */ lambda((schema) => make8(new Arrays(false, [], [schema.ast]), {
  value: schema
}));
function makeUnion(ast, members) {
  return make8(ast, {
    members,
    mapMembers(f, options) {
      const members = f(this.members);
      return makeUnion(union(members, this.ast.options, options?.unsafePreserveChecks ? this.ast.checks : undefined), members);
    }
  });
}
function Union2(members, options) {
  return makeUnion(union(members, options, undefined), members);
}
function Literals(literals) {
  const members = literals.map(Literal2);
  return make8(union(members, undefined, undefined), {
    literals,
    members,
    mapMembers(f) {
      return Union2(f(this.members));
    },
    pick(literals) {
      return Literals(literals);
    },
    transform(to) {
      return Union2(members.map((member, index) => member.transform(to[index])));
    }
  });
}
var NullOr = /* @__PURE__ */ lambda((self) => Union2([self, Null2]));
var UndefinedOr = /* @__PURE__ */ lambda((self) => Union2([self, Undefined2]));
function check(...checks) {
  return (self) => self.check(...checks);
}
function brand(identifier) {
  return (schema) => make8(schema.ast, {
    schema,
    identifier
  });
}
function decodeTo2(to, transformation) {
  return (from) => {
    return make8(decodeTo(from.ast, to.ast, transformation ? makeTransformation(transformation) : passthrough2()), {
      from,
      to
    });
  };
}
function withConstructorDefault2(defaultValue) {
  return (schema) => make8(withConstructorDefault(schema.ast, defaultValue), {
    schema
  });
}
function tag(literal) {
  return Literal2(literal).pipe(withConstructorDefault2(succeed5(literal)));
}
function TaggedStruct(value, fields) {
  return Struct({
    _tag: tag(value),
    ...fields
  });
}
function instanceOf(constructor, annotations) {
  return declare((u) => u instanceof constructor, annotations);
}
function link() {
  return (encodeTo, transformation) => {
    return new Link(encodeTo.ast, makeTransformation(transformation));
  };
}
var makeFilter2 = makeFilter;
function isPattern2(regExp, annotations) {
  const source = regExp.source;
  const flags = regExp.flags;
  const canExport = /^[dg]*uy?$/.test(flags);
  return isPattern(regExp, {
    toJsonSchema: () => canExport ? {
      pattern: flags.endsWith("y") ? `^(?:${source})` : source
    } : [{}, true],
    ...annotations
  });
}
function isBase64(annotations) {
  const pattern = "^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$";
  const regExp = /^[0-9a-zA-Z+/]*={0,2}$/;
  return makeFilter2((s) => s.length % 4 === 0 && regExp.test(s), {
    expected: "a base64 encoded string",
    representation: {
      id: "effect/schema/isBase64",
      payload: null
    },
    toJsonSchema: () => ({
      pattern
    }),
    arbitraryConstraint: {
      patterns: [{
        source: pattern,
        flags: ""
      }]
    },
    ...annotations
  });
}
function isInt(annotations) {
  return makeFilter2((n) => globalThis.Number.isSafeInteger(n), {
    expected: "an integer",
    representation: {
      id: "effect/schema/isInt",
      payload: null
    },
    toJsonSchema: () => ({
      type: "integer",
      minimum: globalThis.Number.MIN_SAFE_INTEGER,
      maximum: globalThis.Number.MAX_SAFE_INTEGER
    }),
    arbitraryConstraint: {
      number: "integer"
    },
    ...annotations
  });
}
var Int = /* @__PURE__ */ Number5.check(/* @__PURE__ */ isInt());
var RegExp2 = /* @__PURE__ */ instanceOf(globalThis.RegExp, {
  representation: {
    id: "effect/schema/RegExp",
    payload: null
  },
  expected: "RegExp",
  toCodecJson: () => link()(Struct({
    source: String5,
    flags: String5
  }), transformEffect2({
    decode: (e, options) => try_2({
      try: () => new globalThis.RegExp(e.source, e.flags),
      catch: () => new InvalidValue({
        expected: "valid RegExp source and flags"
      }, e, options)
    }),
    encode: (regExp) => succeed5({
      source: regExp.source,
      flags: regExp.flags
    })
  }))
});
var URLString = /* @__PURE__ */ String5.annotate({
  expected: "a string that will be decoded as a URL"
});
var URL2 = /* @__PURE__ */ instanceOf(globalThis.URL, {
  representation: {
    id: "effect/schema/URL",
    payload: null
  },
  expected: "URL",
  toCodecJson: () => link()(URLString, urlFromString)
});
var File = /* @__PURE__ */ instanceOf(globalThis.File, {
  representation: {
    id: "effect/schema/File",
    payload: null
  },
  expected: "File",
  toCodecJson: () => link()(Struct({
    data: String5.check(isBase64()),
    type: String5,
    name: String5,
    lastModified: Int
  }), transformEffect2({
    decode: (e, options) => match(decode(e.data), {
      onFailure: () => fail6(new InvalidValue({
        expected: "a valid Base64 string"
      }, e.data, options)),
      onSuccess: (bytes) => {
        const buffer = new globalThis.Uint8Array(bytes);
        return succeed5(new globalThis.File([buffer], e.name, {
          type: e.type,
          lastModified: e.lastModified
        }));
      }
    }),
    encode: (file, options) => tryPromise2({
      try: async () => {
        const bytes = new globalThis.Uint8Array(await file.arrayBuffer());
        return {
          data: encode(bytes),
          type: file.type,
          name: file.name,
          lastModified: file.lastModified
        };
      },
      catch: () => new InvalidValue({
        expected: "a readable File"
      }, file, options)
    })
  }))
});
var URLSearchParams2 = /* @__PURE__ */ instanceOf(globalThis.URLSearchParams, {
  representation: {
    id: "effect/schema/URLSearchParams",
    payload: null
  },
  expected: "URLSearchParams",
  toCodecJson: () => link()(String5.annotate({
    expected: "a query string that will be decoded as URLSearchParams"
  }), transform2({
    decode: (e) => new globalThis.URLSearchParams(e),
    encode: (params) => params.toString()
  }))
});
var Base64String = /* @__PURE__ */ String5.annotate({
  expected: "a base64 encoded string that will be decoded as Uint8Array",
  format: "byte",
  contentEncoding: "base64"
});
var Uint8Array2 = /* @__PURE__ */ instanceOf(globalThis.Uint8Array, {
  representation: {
    id: "effect/schema/Uint8Array",
    payload: null
  },
  expected: "Uint8Array",
  toCodecJson: () => link()(Base64String, uint8ArrayFromBase64String)
});
var arbitraryMinimumDateTimestamp = -8640000000000000;
var arbitraryMaximumDateTimestamp = 8640000000000000;
var arbitraryMinimumZonedDateTimeTimestamp = arbitraryMinimumDateTimestamp + 14 * 60 * 60 * 1000;
var arbitraryMaximumZonedDateTimeTimestamp = arbitraryMaximumDateTimestamp - 14 * 60 * 60 * 1000;
var arbitraryMinimumTimeZoneOffset = -12 * 60 * 60 * 1000;
var arbitraryMaximumTimeZoneOffset = 14 * 60 * 60 * 1000;
var immerable = /* @__PURE__ */ globalThis.Symbol.for("immer-draftable");
var payloadToken = {};
function makeClass(Inherited, identifier, struct2, annotations, proto) {
  const getClassSchema = getClassSchemaFactory(struct2, identifier, annotations);
  const ClassTypeId = getClassTypeId(identifier);
  const out = class extends Inherited {
    constructor(...[input, options]) {
      const internalOptions = options;
      const payload = internalOptions?.["~payload"];
      const value = payload?.token === payloadToken ? payload.value : struct2.make(input ?? {}, options);
      super(value, {
        ...options,
        disableChecks: true,
        "~payload": {
          token: payloadToken,
          value
        }
      });
    }
    static [TypeId10] = TypeId10;
    get [ClassTypeId]() {
      return ClassTypeId;
    }
    static [immerable] = true;
    static identifier = identifier;
    static fields = struct2.fields;
    static get ast() {
      return getClassSchema(this).ast;
    }
    static pipe() {
      return pipeArguments(this, arguments);
    }
    static rebuild(ast) {
      return getClassSchema(this).rebuild(ast);
    }
    static make(input, options) {
      return makeClassSync(toType(getClassSchema(this).ast), input ?? {}, options, (fields) => makeClassTrusted(this, fields));
    }
    static makeOption(input, options) {
      return makeOption(getClassSchema(this))(input ?? {}, options);
    }
    static makeEffect(input, options) {
      return getClassSchema(this).makeEffect(input ?? {}, options);
    }
    static annotate(annotations) {
      return this.rebuild(annotate(this.ast, annotations));
    }
    static annotateKey(annotations) {
      return this.rebuild(annotateKey(this.ast, annotations));
    }
    static check(...checks) {
      return this.rebuild(appendChecks(this.ast, checks));
    }
    static extend(identifier2) {
      return (schema, annotations) => {
        const extension = isStruct(schema) ? schema : Struct(schema);
        const fields = {
          ...struct2.fields,
          ...extension.fields
        };
        const ast = struct(fields, struct2.ast.checks, {
          identifier: identifier2
        });
        return makeClass(this, identifier2, makeStruct(appendChecks(ast, extension.ast.checks), fields), annotations, proto);
      };
    }
    static mapFields(f, options) {
      return struct2.mapFields(f, options);
    }
  };
  if (proto !== undefined) {
    Object.assign(out.prototype, proto(identifier));
  }
  return out;
}
function makeClassTrusted(self, fields) {
  return new self(fields, {
    "~payload": {
      token: payloadToken,
      value: fields
    }
  });
}
function getClassTransformation(self) {
  return new Transformation(transform((input) => makeClassTrusted(self, input)), passthrough());
}
function getClassTypeId(identifier) {
  return `~effect/Schema/Class/${identifier}`;
}
function getClassSchemaFactory(from, identifier, annotations) {
  let memo;
  return (self) => {
    if (memo !== undefined) {
      return memo;
    }
    const ClassTypeId = getClassTypeId(identifier);
    const isClassValue = (input) => input instanceof self || hasProperty2(input, ClassTypeId);
    const transformation = getClassTransformation(self);
    const to = make8(new Declaration([from.ast], () => (input, ast, options) => {
      return isClassValue(input) ? succeed5(input) : fail6(new InvalidType(ast, input, options));
    }, {
      identifier,
      [CONSTRUCTOR_ANNOTATION_KEY]: ([from]) => ({
        isConstructed: isClassValue,
        link: new Link(from, transformation)
      }),
      toCodec: ([from]) => new Link(from.ast, transformation),
      toEquivalence: ([from]) => from,
      toFormatter: ([from]) => (t) => `${self.identifier}(${from(t)})`,
      [SENTINELS_ANNOTATION_KEY]: collectSentinels(from.ast),
      ...annotations
    }));
    return memo = decodeTo2(to, transformation)(from);
  };
}
function isStruct(schema) {
  return isSchema(schema);
}
var Error3 = (identifier) => (schema, annotations) => {
  const struct = isStruct(schema) ? schema : Struct(schema);
  const self = makeClass(Error2, identifier, struct, annotations, (identifier) => ({
    name: identifier
  }));
  return self;
};
var TaggedError3 = (identifier) => {
  return (tagValue, schema, annotations) => {
    const struct = isStruct(schema) ? schema.mapFields((fields) => ({
      _tag: tag(tagValue),
      ...fields
    }), {
      unsafePreserveChecks: true
    }) : TaggedStruct(tagValue, schema);
    return Error3(identifier ?? tagValue)(struct, annotations);
  };
};

// node_modules/@sibylline-labs/hera/dist/core/schema/decode/error.js
function formatIssuePath(path) {
  if (path.length === 0) {
    return "";
  }
  let out = "";
  for (let i = 0;i < path.length; i++) {
    const seg = path[i];
    if (typeof seg === "number") {
      out += `[${String(seg)}]`;
    } else if (typeof seg === "symbol") {
      const symText = seg.description ? `Symbol(${seg.description})` : "Symbol()";
      out += out.length === 0 ? symText : `.${symText}`;
    } else {
      const str = String(seg);
      if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(str)) {
        out += out.length === 0 ? str : `.${str}`;
      } else {
        out += `[${JSON.stringify(str)}]`;
      }
    }
  }
  return out;
}
function formatIssueSummaryMessage(issues) {
  if (issues.length === 0) {
    return "Schema validation failed";
  }
  return issues.map((issue) => {
    const pathStr = formatIssuePath(issue.path);
    return pathStr.length > 0 ? `${pathStr}: ${issue.message}` : issue.message;
  }).join("; ");
}
var BaseHeraSchemaError = TaggedError2("HeraSchemaError");

class HeraSchemaError extends BaseHeraSchemaError {
  constructor(issues, summary) {
    const frozenIssues = Object.freeze(issues.map((item) => Object.freeze({
      path: Object.freeze([...item.path]),
      code: item.code,
      expected: item.expected,
      message: item.message ?? `Expected ${item.expected}`
    })));
    super({
      message: summary ?? formatIssueSummaryMessage(frozenIssues),
      issues: frozenIssues
    });
  }
  toJSON() {
    return {
      _tag: "HeraSchemaError",
      message: this.message,
      issues: this.issues
    };
  }
}
function isHeraSchemaError(u) {
  return u instanceof HeraSchemaError || typeof u === "object" && u !== null && "_tag" in u && u._tag === "HeraSchemaError" && "issues" in u && Array.isArray(u.issues);
}

// node_modules/@sibylline-labs/hera/dist/core/schema/decode/ast-describer.js
function readStaticAnnotation(annotations) {
  if (!annotations) {
    return;
  }
  if (typeof annotations.expected === "string" && annotations.expected.length > 0) {
    return annotations.expected;
  }
  if (typeof annotations.identifier === "string" && annotations.identifier.length > 0) {
    return annotations.identifier;
  }
  if (typeof annotations.title === "string" && annotations.title.length > 0) {
    return annotations.title;
  }
  return;
}
function describeAstChecks(checks) {
  if (!checks || checks.length === 0) {
    return;
  }
  for (let i = checks.length - 1;i >= 0; i--) {
    const check = checks[i];
    if (!check)
      continue;
    const ann = readStaticAnnotation(check.annotations);
    if (ann !== undefined) {
      return ann;
    }
  }
  return;
}
function describeAstExpected(ast) {
  return describeAst(ast, new Set) ?? "never";
}
function describeAst(ast, entered) {
  const fromAnnotation = readStaticAnnotation(ast.annotations);
  if (fromAnnotation !== undefined) {
    return fromAnnotation;
  }
  const fromChecks = describeAstChecks(ast.checks);
  if (fromChecks !== undefined) {
    return fromChecks;
  }
  switch (ast._tag) {
    case "String":
      return "string";
    case "Number":
      return "number";
    case "Boolean":
      return "boolean";
    case "BigInt":
      return "bigint";
    case "Symbol":
      return "symbol";
    case "Null":
      return "null";
    case "Undefined":
      return "undefined";
    case "Void":
      return "void";
    case "Never":
      return "never";
    case "Unknown":
      return "unknown";
    case "Any":
      return "any";
    case "ObjectKeyword":
      return "object";
    case "UniqueSymbol":
      return typeof ast.symbol.description === "string" ? `Symbol(${ast.symbol.description})` : "symbol";
    case "Literal":
      return typeof ast.literal === "string" ? JSON.stringify(ast.literal) : String(ast.literal);
    case "Enum":
      return ast.enums.map(([, val]) => JSON.stringify(val)).join(" | ") || "enum";
    case "TemplateLiteral":
      return "template literal";
    case "Arrays":
      return "array";
    case "Objects":
      return "object";
    case "Union": {
      const parts = ast.types.flatMap((member) => describeAst(member, entered) ?? []);
      return parts.length > 0 ? parts.join(" | ") : "never";
    }
    case "Suspend":
      if (entered.has(ast)) {
        return;
      }
      entered.add(ast);
      return describeAst(ast.thunk(), entered);
    case "Declaration":
      return "Declaration";
  }
}
function describeFilterExpected(filter, fallbackAst) {
  const fromFilter = readStaticAnnotation(filter.annotations);
  if (fromFilter !== undefined) {
    return fromFilter;
  }
  if (fallbackAst !== undefined) {
    return describeAstExpected(fallbackAst);
  }
  return "constraint satisfaction";
}
var CLASS_ANNOTATION = "~constructor";
function containersOf(roots) {
  const seen = new Set;
  const containers = [];
  const visit = (ast) => {
    if (seen.has(ast)) {
      return;
    }
    seen.add(ast);
    ast.encoding?.forEach((link) => visit(link.to));
    switch (ast._tag) {
      case "Suspend":
        visit(ast.thunk());
        break;
      case "Union":
        ast.types.forEach(visit);
        break;
      case "Declaration":
        if (ast.annotations !== undefined && CLASS_ANNOTATION in ast.annotations) {
          ast.typeParameters.forEach(visit);
        }
        break;
      case "Objects":
      case "Arrays":
        containers.push(ast);
    }
  };
  roots.forEach(visit);
  return containers;
}
function declaredChild(container, seg) {
  if (container._tag === "Objects") {
    const types = container.propertySignatures.filter((ps) => ps.name === seg).map((ps) => ps.type);
    return types.length > 0 ? { types } : undefined;
  }
  if (typeof seg !== "number") {
    return;
  }
  const element = seg < container.elements.length ? container.elements[seg] : container.rest[0];
  return { types: element === undefined ? [] : [element] };
}
function undeclaredTypes(container) {
  if (container._tag === "Objects") {
    return container.indexSignatures.map((signature) => signature.type);
  }
  const element = container.rest[0] ?? container.elements[0];
  return element === undefined ? [] : [element];
}
function sanitizePointerPath(pointerPath, parentAst) {
  const sanitized = [];
  let asts = parentAst === undefined ? [] : [parentAst];
  for (const seg of pointerPath) {
    const containers = containersOf(asts);
    if (containers.length === 0) {
      sanitized.push(typeof seg === "number" ? seg : "$key");
      asts = [];
      continue;
    }
    const declared = containers.flatMap((container) => declaredChild(container, seg) ?? []);
    if (declared.length > 0) {
      sanitized.push(seg);
      asts = declared.flatMap((child) => child.types);
    } else {
      sanitized.push(containers.some((container) => container._tag === "Objects") ? "$key" : "$index");
      asts = containers.flatMap(undeclaredTypes);
    }
  }
  const [only] = asts;
  return { sanitized, childAst: asts.length > 1 ? new Union(asts) : only };
}

// node_modules/@sibylline-labs/hera/dist/core/schema/decode/issue-formatter.js
function collectIssues2(issue, path, parentAst) {
  switch (issue._tag) {
    case "Pointer": {
      if (issue.issue._tag === "UnexpectedKey") {
        return collectIssues2(issue.issue, [...path, "$key"], parentAst);
      }
      const { sanitized, childAst } = sanitizePointerPath(issue.path, parentAst);
      return collectIssues2(issue.issue, [...path, ...sanitized], childAst);
    }
    case "Composite": {
      const compositeAst = issue.ast;
      const results = [];
      for (let i = 0;i < issue.issues.length; i++) {
        const child = issue.issues[i];
        if (!child)
          continue;
        results.push(...collectIssues2(child, path, compositeAst));
      }
      if (results.length > 0) {
        return results;
      }
      const expected = describeAstExpected(compositeAst);
      return [
        {
          path,
          code: "Composite",
          expected,
          message: `Expected ${expected}`
        }
      ];
    }
    case "Filter": {
      const expected = describeFilterExpected(issue.filter, parentAst);
      const inner = issue.issue;
      if (inner._tag === "InvalidValue") {
        return [
          {
            path,
            code: "Filter",
            expected,
            message: `Expected ${expected}`
          }
        ];
      }
      const nested = collectIssues2(inner, path, parentAst);
      return nested.map((item) => ({
        path: item.path,
        code: "Filter",
        expected: item.expected === "valid value" ? expected : item.expected,
        message: item.expected === "valid value" ? `Expected ${expected}` : item.message
      }));
    }
    case "Encoding": {
      const inner = issue.issue;
      if (inner._tag === "InvalidValue" || inner._tag === "Forbidden") {
        const expected = describeAstExpected(issue.ast);
        return [
          {
            path,
            code: "Encoding",
            expected,
            message: `Encoding failed for ${expected}`
          }
        ];
      }
      const nested = collectIssues2(inner, path, issue.ast);
      return nested.map((item) => ({
        path: item.path,
        code: item.code === "InvalidValue" ? "Encoding" : item.code,
        expected: item.expected,
        message: item.message
      }));
    }
    case "MissingKey": {
      const expected = readStaticAnnotation(issue.annotations) ?? (parentAst !== undefined ? describeAstExpected(parentAst) : "required property");
      return [
        {
          path,
          code: "MissingKey",
          expected,
          message: "Missing required key"
        }
      ];
    }
    case "UnexpectedKey": {
      return [
        {
          path,
          code: "UnexpectedKey",
          expected: "no unexpected keys",
          message: "Unexpected key in object"
        }
      ];
    }
    case "InvalidType": {
      const expected = describeAstExpected(issue.ast);
      return [
        {
          path,
          code: "InvalidType",
          expected,
          message: `Expected ${expected}`
        }
      ];
    }
    case "InvalidValue": {
      const expected = readStaticAnnotation(issue.annotations) ?? (parentAst !== undefined ? describeAstExpected(parentAst) : "valid value");
      return [
        {
          path,
          code: "InvalidValue",
          expected,
          message: `Expected ${expected}`
        }
      ];
    }
    case "Forbidden": {
      const expected = readStaticAnnotation(issue.annotations) ?? (parentAst !== undefined ? describeAstExpected(parentAst) : "permitted operation");
      return [
        {
          path,
          code: "Forbidden",
          expected,
          message: `Forbidden operation (${expected})`
        }
      ];
    }
    case "AnyOf": {
      const members = issue.issues.map((child) => collectIssues2(child, path, issue.ast));
      const [only] = members;
      if (members.length === 1 && only?.some((item) => item.path.length > path.length)) {
        return only;
      }
      const onlyUnknownKeys = members.filter((items) => items.length > 0 && items.every((item) => item.code === "UnexpectedKey"));
      if (onlyUnknownKeys.length === 1 && onlyUnknownKeys[0] !== undefined) {
        return onlyUnknownKeys[0];
      }
      const expected = describeAstExpected(issue.ast);
      return [
        {
          path,
          code: "AnyOf",
          expected,
          message: `Expected any of: ${expected}`
        }
      ];
    }
    case "OneOf": {
      const expected = describeAstExpected(issue.ast);
      return [
        {
          path,
          code: "OneOf",
          expected,
          message: `Expected exactly one of: ${expected}`
        }
      ];
    }
  }
}
function formatIssues(issueOrError) {
  if (isHeraSchemaError(issueOrError)) {
    return issueOrError.issues;
  }
  const rootIssue = isSchemaError2(issueOrError) ? issueOrError.issue : issueOrError;
  return collectIssues2(rootIssue, []);
}

// node_modules/@sibylline-labs/hera/dist/core/schema/decode/decoders.js
var PARSE_OPTIONS_STRIPPED = Object.freeze({
  errors: "all",
  reportInput: false
});
var PARSE_OPTIONS_STRICT = Object.freeze({
  ...PARSE_OPTIONS_STRIPPED,
  onExcessProperty: "error"
});
function toHeraSchemaError(schemaError) {
  return new HeraSchemaError(formatIssues(schemaError.issue));
}
function resultRunner(schema, options) {
  const exitDecoder = decodeUnknownExit2(schema);
  return (input) => {
    const exit = exitDecoder(input, options);
    if (exit._tag === "Success") {
      return succeed2(exit.value);
    }
    const failReason = exit.cause.reasons.find((r) => r._tag === "Fail");
    if (failReason !== undefined && failReason._tag === "Fail") {
      return fail3(toHeraSchemaError(failReason.error));
    }
    return fail3(new HeraSchemaError([]));
  };
}
function syncRunner(schema, options) {
  const resultDecoder = resultRunner(schema, options);
  return (input) => {
    const res = resultDecoder(input);
    if (isFailure2(res)) {
      throw res.failure;
    }
    return res.success;
  };
}
function decodeResult(schema, ...args) {
  const run = resultRunner(schema, PARSE_OPTIONS_STRIPPED);
  return args.length === 0 ? run : run(args[0]);
}
function decodeSync(schema, ...args) {
  const run = syncRunner(schema, PARSE_OPTIONS_STRIPPED);
  return args.length === 0 ? run : run(args[0]);
}

// node_modules/@sibylline-labs/hera/dist/core/schema/brand/factory.js
function brandedId(brandName, pattern, meta) {
  const identifier = meta?.identifier ?? brandName;
  const title = meta?.title ?? brandName;
  const expected = `${identifier} matching ${String(pattern)}`;
  const checkAnnotations = {
    identifier,
    title,
    expected,
    ...meta?.description !== undefined ? { description: meta.description } : {}
  };
  const schemaAnnotations = {
    identifier,
    title,
    expected,
    ...meta?.description !== undefined ? { description: meta.description } : {},
    ...meta?.examples !== undefined ? { examples: meta.examples } : {}
  };
  const baseSchema = String5.pipe(check(isPattern2(pattern, checkAnnotations)), brand(brandName)).annotate(schemaAnnotations);
  const isGuard = (u) => typeof u === "string" && pattern.test(u);
  const makeFn = (input) => {
    if (typeof input === "string" && pattern.test(input)) {
      return input;
    }
    return decodeSync(baseSchema, input);
  };
  const optionFn = (u) => isGuard(u) ? some2(u) : none2();
  Object.defineProperties(baseSchema, {
    brandName: {
      value: brandName,
      enumerable: true,
      configurable: false,
      writable: false
    },
    pattern: {
      value: pattern,
      enumerable: true,
      configurable: false,
      writable: false
    },
    make: {
      value: makeFn,
      enumerable: false,
      configurable: true,
      writable: false
    },
    makeOption: {
      value: optionFn,
      enumerable: false,
      configurable: true,
      writable: false
    },
    is: {
      value: isGuard,
      enumerable: true,
      configurable: false,
      writable: false
    },
    option: {
      value: optionFn,
      enumerable: true,
      configurable: false,
      writable: false
    }
  });
  return baseSchema;
}

// node_modules/@sibylline-labs/hera/dist/core/schema/eris/primitives.js
var SERVICE_NAME_PATTERN = /^(?=.{1,63}$)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
var ENV_NAME_PATTERN = /^(?=.{1,32}$)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
var KEY_NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,127}$/;
var GCP_PROJECT_ID_PATTERN = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
var LOGFIRE_PROJECT_PATTERN = /^(?=.{1,50}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
var ERROR_SLUG_PATTERN = /^(?=.{3,128}$)[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
var ServiceName = brandedId("ServiceName", SERVICE_NAME_PATTERN, {
  title: "Service Name",
  description: "Kebab-case Eris service identifier (1..63 chars)"
});
var EnvName = brandedId("EnvName", ENV_NAME_PATTERN, {
  title: "Environment Name",
  description: "Canonical or patterned Eris environment name (1..32 chars)"
});
var KeyName = brandedId("KeyName", KEY_NAME_PATTERN, {
  title: "Config/Secret Key Name",
  description: "SCREAMING_SNAKE_CASE config or secret key identifier (1..128 chars)"
});
var GcpProjectId = brandedId("GcpProjectId", GCP_PROJECT_ID_PATTERN, {
  title: "GCP Project ID",
  description: "Google Cloud project identifier (6..30 lowercase chars, digits, hyphens)"
});
var LogfireProject = brandedId("LogfireProject", LOGFIRE_PROJECT_PATTERN, {
  title: "Logfire Project",
  description: "Logfire project name (1..50 lowercase alphanumerics, single inner hyphens)",
  examples: ["billing-api", "dev"]
});
var ErrorSlug = brandedId("ErrorSlug", ERROR_SLUG_PATTERN, {
  title: "Error Slug",
  description: "Kebab-case diagnostic error code slug (<family>-<reason>)"
});

// node_modules/@sibylline-labs/hera/dist/core/http/errors.js
var DEFAULT_MAX_RESPONSE_BYTES = 64 * 1024;
var DEFAULT_HTTP_TIMEOUT_MS = 1e4;

class RateLimitedError extends TaggedError3()("RateLimitedError", {
  slug: ErrorSlug,
  status: Literal2(429),
  url: String5,
  method: String5,
  retryAfterSeconds: NullOr(Number5),
  retryAfterMs: NullOr(Number5),
  body: optional2(String5)
}) {
  static is(u) {
    return typeof u === "object" && u !== null && "_tag" in u && u._tag === "RateLimitedError";
  }
  get message() {
    const suffix = this.retryAfterSeconds !== null ? ` (retry after ${this.retryAfterSeconds}s)` : "";
    return `HTTP 429 Too Many Requests from ${this.method} ${this.url}${suffix}`;
  }
}
var HeraHttpErrorReasonSchema = Literals([
  "Timeout",
  "PayloadTooLarge",
  "NetworkError",
  "HttpStatusError",
  "RedirectRefused",
  "DecodeError",
  "GraphqlError"
]);
var HeraGraphqlErrorEntry = Struct({
  message: String5,
  path: optional2(ArraySchema(Union2([String5, Number5]))),
  code: optional2(String5)
});

class HeraHttpError extends TaggedError3()("HeraHttpError", {
  reason: HeraHttpErrorReasonSchema,
  slug: ErrorSlug,
  url: String5,
  method: String5,
  status: optional2(Number5),
  timeoutMs: optional2(Number5),
  maxBytes: optional2(Number5),
  body: optional2(String5),
  issues: optional2(ArraySchema(Unknown2)),
  graphqlErrors: optional2(ArraySchema(HeraGraphqlErrorEntry)),
  cause: optional2(Unknown2)
}) {
  static is(u) {
    return typeof u === "object" && u !== null && "_tag" in u && u._tag === "HeraHttpError";
  }
  get message() {
    switch (this.reason) {
      case "Timeout":
        return `HTTP request timed out after ${this.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS}ms (${this.method} ${this.url})`;
      case "PayloadTooLarge":
        return `HTTP response body exceeded maxBytes (${this.maxBytes ?? DEFAULT_MAX_RESPONSE_BYTES} bytes) from ${this.method} ${this.url}`;
      case "HttpStatusError":
        return `HTTP ${this.status ?? 0} from ${this.method} ${this.url}`;
      case "RedirectRefused":
        return `HTTP ${this.status ?? 0} redirect refused from ${this.method} ${this.url}`;
      case "DecodeError":
        return `HTTP response failed schema validation from ${this.method} ${this.url}`;
      case "NetworkError":
        return `HTTP network error from ${this.method} ${this.url}`;
      case "GraphqlError":
        return `GraphQL errors (${this.graphqlErrors?.length ?? 0}) from ${this.method} ${this.url}`;
    }
  }
}
function makeTimeoutHttpError(url, method, timeoutMs) {
  return new HeraHttpError({
    reason: "Timeout",
    slug: ErrorSlug.make("http-timeout"),
    url,
    method,
    timeoutMs
  });
}
function makeNetworkHttpError(url, method, cause, status) {
  return new HeraHttpError({
    reason: "NetworkError",
    slug: ErrorSlug.make("http-network-error"),
    url,
    method,
    ...status !== undefined ? { status } : {},
    cause
  });
}
function makePayloadTooLargeHttpError(url, method, status, maxBytes, body) {
  return new HeraHttpError({
    reason: "PayloadTooLarge",
    slug: ErrorSlug.make("http-payload-too-large"),
    url,
    method,
    status,
    maxBytes,
    ...body !== undefined ? { body } : {}
  });
}
function makeStatusHttpError(url, method, status, body) {
  return new HeraHttpError({
    reason: "HttpStatusError",
    slug: ErrorSlug.make("http-status-error"),
    url,
    method,
    status,
    body
  });
}
function makeRedirectRefusedHttpError(url, method, status) {
  return new HeraHttpError({
    reason: "RedirectRefused",
    slug: ErrorSlug.make("http-redirect-refused"),
    url,
    method,
    status
  });
}
function makeDecodeHttpError(url, method, status, cause, issues) {
  return new HeraHttpError({
    reason: "DecodeError",
    slug: ErrorSlug.make("http-decode-error"),
    url,
    method,
    status,
    ...issues !== undefined ? { issues } : {},
    cause
  });
}
function makeRateLimitedHttpError(url, method, resolved, body) {
  return new RateLimitedError({
    slug: ErrorSlug.make("http-rate-limited"),
    status: 429,
    url,
    method,
    retryAfterSeconds: resolved.retryAfterSeconds,
    retryAfterMs: resolved.retryAfterMs,
    body
  });
}
function makeGraphqlHttpError(url, method, status, graphqlErrors) {
  return new HeraHttpError({
    reason: "GraphqlError",
    slug: ErrorSlug.make("http-graphql-error"),
    url,
    method,
    status,
    graphqlErrors
  });
}

// node_modules/@sibylline-labs/hera/dist/core/http/retry-after.js
var DELTA_SECONDS_RE = /^\d+$/;
var WKDAY = "(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)";
var WEEKDAY = "(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)";
var MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)";
var IMF_FIXDATE_RE = new RegExp(`^${WKDAY}, \\d{2} ${MONTH} \\d{4} \\d{2}:\\d{2}:\\d{2} GMT$`);
var RFC850_DATE_RE = new RegExp(`^${WEEKDAY}, \\d{2}-${MONTH}-\\d{2} \\d{2}:\\d{2}:\\d{2} GMT$`);
var ASCTIME_DATE_RE = new RegExp(`^${WKDAY} ${MONTH} (?: \\d|\\d{2}) \\d{2}:\\d{2}:\\d{2} \\d{4}$`);
function parseHttpDateMs(trimmed) {
  if (IMF_FIXDATE_RE.test(trimmed) || RFC850_DATE_RE.test(trimmed) || ASCTIME_DATE_RE.test(trimmed)) {
    const normalized = ASCTIME_DATE_RE.test(trimmed) ? `${trimmed} GMT` : trimmed;
    const ms = Date.parse(normalized);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}
function parseRetryAfter(raw, nowMs = Date.now()) {
  if (typeof raw !== "string") {
    return { retryAfterSeconds: null, retryAfterMs: null };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { retryAfterSeconds: null, retryAfterMs: null };
  }
  if (DELTA_SECONDS_RE.test(trimmed)) {
    const seconds = Number(trimmed);
    if (!Number.isFinite(seconds) || seconds < 0 || !Number.isSafeInteger(seconds) || !Number.isSafeInteger(seconds * 1000)) {
      return { retryAfterSeconds: null, retryAfterMs: null };
    }
    return {
      retryAfterSeconds: seconds,
      retryAfterMs: seconds * 1000
    };
  }
  const dateMs = parseHttpDateMs(trimmed);
  if (dateMs !== null) {
    const deltaMs = Math.max(0, dateMs - nowMs);
    const deltaSec = Math.max(0, Math.ceil((dateMs - nowMs) / 1000));
    if (!Number.isSafeInteger(deltaSec) || !Number.isSafeInteger(deltaMs)) {
      return { retryAfterSeconds: null, retryAfterMs: null };
    }
    return {
      retryAfterSeconds: deltaSec,
      retryAfterMs: deltaMs
    };
  }
  return { retryAfterSeconds: null, retryAfterMs: null };
}
function extractBodyRetryAfter(text, nowMs) {
  if (!text || text.length === 0) {
    return { retryAfterSeconds: null, retryAfterMs: null };
  }
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null) {
      const candidate = Reflect.get(parsed, "retry_after") ?? Reflect.get(parsed, "retryAfter");
      if (typeof candidate === "number" && Number.isFinite(candidate) && candidate >= 0) {
        const sec = Math.ceil(candidate);
        return { retryAfterSeconds: sec, retryAfterMs: sec * 1000 };
      }
      if (typeof candidate === "string") {
        return parseRetryAfter(candidate, nowMs);
      }
    }
  } catch {}
  return { retryAfterSeconds: null, retryAfterMs: null };
}

// node_modules/@sibylline-labs/hera/dist/core/http/body-reader.js
async function readBytesBounded(body, maxBytes = DEFAULT_MAX_RESPONSE_BYTES, signal) {
  if (!body) {
    return { bytes: new Uint8Array(0), truncated: false, byteLength: 0 };
  }
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
  }
  const reader = body.getReader();
  const chunks = [];
  let totalBytes = 0;
  let truncated = false;
  const onAbort = () => {
    reader.cancel(signal?.reason).catch(() => {});
  };
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    while (true) {
      if (signal?.aborted) {
        throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
      }
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!value || value.byteLength === 0) {
        continue;
      }
      if (totalBytes + value.byteLength > maxBytes) {
        const remaining = Math.max(0, maxBytes - totalBytes);
        if (remaining > 0) {
          chunks.push(value.subarray(0, remaining));
          totalBytes += remaining;
        }
        truncated = true;
        reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } finally {
    signal?.removeEventListener("abort", onAbort);
    try {
      reader.releaseLock();
    } catch {}
  }
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes: merged, truncated, byteLength: totalBytes };
}
async function readTextBounded(body, maxBytes = DEFAULT_MAX_RESPONSE_BYTES, signal) {
  const { bytes, truncated, byteLength } = await readBytesBounded(body, maxBytes, signal);
  return { text: new TextDecoder().decode(bytes), truncated, byteLength };
}
function buildRequestHeaders(input, hasJsonBody) {
  const headers = new Headers;
  if (input instanceof Headers) {
    input.forEach((value, key) => {
      headers.set(key, value);
    });
  } else if (input !== undefined) {
    for (const [key, rawVal] of Object.entries(input)) {
      if (rawVal === undefined) {
        continue;
      }
      const resolved = isRedacted(rawVal) ? value2(rawVal) : rawVal;
      headers.set(key, resolved);
    }
  }
  if (hasJsonBody && !headers.has("content-type")) {
    headers.set("content-type", "application/json; charset=utf-8");
  }
  return headers;
}
function serializeRequestBody(body) {
  if (body === undefined) {
    return { serialized: undefined, isJson: false };
  }
  if (typeof body === "string") {
    return { serialized: body, isJson: false };
  }
  if (body instanceof Uint8Array) {
    return { serialized: body, isJson: false };
  }
  return { serialized: JSON.stringify(body), isJson: true };
}
function isRedirectResponse(res) {
  return res.status >= 300 && res.status < 400 || res.type === "opaqueredirect";
}

// node_modules/@sibylline-labs/hera/dist/core/http/gunzip.js
function assertLimit(limit) {
  if (!Number.isSafeInteger(limit) || limit < 0) {
    throw new RangeError(`gunzip limit must be a non-negative safe integer, got ${limit}`);
  }
}
async function gunzipBounded(gzipped, limit) {
  assertLimit(limit);
  const decoded = new Blob([new Uint8Array(gzipped)]).stream().pipeThrough(new DecompressionStream("gzip"));
  const { bytes, truncated } = await readBytesBounded(decoded, limit);
  return truncated ? null : bytes;
}
async function gunzipBase64Bounded(base64, limit) {
  assertLimit(limit);
  return gunzipBounded(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)), limit);
}

// node_modules/@sibylline-labs/hera/dist/core/errors/catalog.js
var HERA_ERROR_STATUSES = [
  400,
  401,
  402,
  403,
  404,
  405,
  409,
  412,
  413,
  422,
  429,
  500,
  502,
  503,
  504
];
function isHeraErrorStatus(u) {
  return typeof u === "number" && HERA_ERROR_STATUSES.includes(u);
}
var HERA_ERROR_CATALOG = {
  bad_request: { status: 400, publicMessage: "Bad request" },
  invalid_request: { status: 400, publicMessage: "Invalid request payload" },
  invalid_request_body: { status: 400, publicMessage: "Invalid request body" },
  invalid_body: { status: 400, publicMessage: "Invalid request body" },
  invalid_query: { status: 400, publicMessage: "Invalid query parameters" },
  invalid_headers: { status: 400, publicMessage: "Invalid request headers" },
  invalid_path_params: { status: 400, publicMessage: "Invalid path parameters" },
  invalid_params: { status: 400, publicMessage: "Invalid path parameters" },
  invalid_json: { status: 400, publicMessage: "Malformed JSON request body" },
  invalid_rpc_input: { status: 400, publicMessage: "Invalid RPC input payload" },
  invalid_cursor: { status: 400, publicMessage: "Invalid pagination cursor" },
  invalid_subject: { status: 400, publicMessage: "Invalid subject identifier" },
  agent_tool_input_invalid: {
    status: 400,
    publicMessage: "Agent tool input does not match its schema"
  },
  agent_model_refused: {
    status: 400,
    publicMessage: "Agent model is not allowed"
  },
  unauthorized: { status: 401, publicMessage: "Unauthorized" },
  invalid_token: { status: 401, publicMessage: "Invalid authentication token" },
  revoked: { status: 401, publicMessage: "Authentication credential revoked" },
  org_mismatch: { status: 401, publicMessage: "Organization context mismatch" },
  invalid_session: { status: 401, publicMessage: "Invalid or expired session" },
  invalid_signature: { status: 401, publicMessage: "Invalid request signature" },
  token_expired: { status: 401, publicMessage: "Authentication token expired" },
  entitlement_lapsed: {
    status: 402,
    publicMessage: "Organization entitlement has lapsed"
  },
  no_seat: {
    status: 402,
    publicMessage: "No active seat assigned for this organization"
  },
  forbidden: { status: 403, publicMessage: "Forbidden" },
  scope_denied: {
    status: 403,
    publicMessage: "Insufficient scope for this operation"
  },
  insufficient_scope: {
    status: 403,
    publicMessage: "Insufficient scope for this operation"
  },
  origin_denied: { status: 403, publicMessage: "Request origin is not allowed" },
  admin_required: {
    status: 403,
    publicMessage: "Administrator privileges required"
  },
  actor_kind_denied: {
    status: 403,
    publicMessage: "Principal kind is not permitted for this route"
  },
  linear_input_forbidden: {
    status: 403,
    publicMessage: "Direct Linear input is forbidden on this endpoint"
  },
  agent_egress_host_denied: {
    status: 403,
    publicMessage: "Agent egress host is not on the allowlist"
  },
  not_found: { status: 404, publicMessage: "Not found" },
  route_not_found: { status: 404, publicMessage: "Route not found" },
  org_not_found: { status: 404, publicMessage: "Organization not found" },
  receipt_not_found: { status: 404, publicMessage: "Receipt not found" },
  cluster_not_found: { status: 404, publicMessage: "Cluster not found" },
  resource_not_found: { status: 404, publicMessage: "Resource not found" },
  method_not_allowed: { status: 405, publicMessage: "HTTP method not allowed" },
  conflict: { status: 409, publicMessage: "Conflict" },
  linear_disconnected: {
    status: 409,
    publicMessage: "Linear integration is not connected"
  },
  org_one_bound: { status: 409, publicMessage: "Organization is already bound" },
  already_bound: { status: 409, publicMessage: "Resource is already bound" },
  workspace_taken: {
    status: 409,
    publicMessage: "Workspace is already claimed by another organization"
  },
  idempotency_conflict: {
    status: 409,
    publicMessage: "Idempotency key conflict"
  },
  precondition_failed: { status: 412, publicMessage: "Precondition failed" },
  payload_too_large: {
    status: 413,
    publicMessage: "Request payload exceeds maximum size"
  },
  unprocessable_entity: { status: 422, publicMessage: "Unprocessable entity" },
  invalid_spec: { status: 422, publicMessage: "Invalid specification" },
  unsupported_contract_version: {
    status: 422,
    publicMessage: "Unsupported contract version"
  },
  rate_limited: { status: 429, publicMessage: "Rate limit exceeded" },
  quota_exceeded: { status: 429, publicMessage: "Quota exceeded" },
  internal_error: { status: 500, publicMessage: "Internal server error" },
  secret_unconfigured: {
    status: 503,
    publicMessage: "Required secret is unconfigured"
  },
  secret_invalid: { status: 503, publicMessage: "Configured secret is invalid" },
  bad_gateway: { status: 502, publicMessage: "Bad gateway" },
  upstream_error: { status: 502, publicMessage: "Upstream service error" },
  service_unavailable: { status: 503, publicMessage: "Service unavailable" },
  internal_unavailable: {
    status: 503,
    publicMessage: "Internal service unavailable"
  },
  accounts_unavailable: {
    status: 503,
    publicMessage: "Accounts service unavailable"
  },
  events_unavailable: {
    status: 503,
    publicMessage: "Events service unavailable"
  },
  yak_unavailable: { status: 503, publicMessage: "Yak service unavailable" },
  graph_unavailable: { status: 503, publicMessage: "Graph service unavailable" },
  gateway_unavailable: {
    status: 503,
    publicMessage: "Gateway service unavailable"
  },
  linear_unavailable: {
    status: 503,
    publicMessage: "Linear service unavailable"
  },
  vendor_unconfigured: {
    status: 503,
    publicMessage: "Vendor integration is not configured"
  },
  agent_egress_unconfigured: {
    status: 503,
    publicMessage: "Agent model egress is not configured"
  },
  gateway_timeout: { status: 504, publicMessage: "Upstream timed out" }
};
var DEFAULT_STATUS_MESSAGES = {
  400: "Bad request",
  401: "Unauthorized",
  402: "Payment required",
  403: "Forbidden",
  404: "Not found",
  405: "HTTP method not allowed",
  409: "Conflict",
  412: "Precondition failed",
  413: "Request payload exceeds maximum size",
  422: "Unprocessable entity",
  429: "Rate limit exceeded",
  500: "Internal server error",
  502: "Bad gateway",
  503: "Service unavailable",
  504: "Upstream timed out"
};
function resolveCatalogPublicMessage(code, status) {
  if (Object.hasOwn(HERA_ERROR_CATALOG, code)) {
    return HERA_ERROR_CATALOG[code].publicMessage;
  }
  if (code.endsWith("_unconfigured")) {
    return "Required service configuration is unconfigured";
  }
  if (code.endsWith("_invalid_config")) {
    return "Service configuration is invalid";
  }
  if (code.endsWith("_unavailable")) {
    return "Upstream service unavailable";
  }
  return status !== undefined ? DEFAULT_STATUS_MESSAGES[status] : "Service unavailable";
}
function resolveCatalogStatus(code) {
  if (Object.hasOwn(HERA_ERROR_CATALOG, code)) {
    return HERA_ERROR_CATALOG[code].status;
  }
  return 503;
}
function isHeraErrorCode(u) {
  if (typeof u !== "string" || u.length === 0) {
    return false;
  }
  if (Object.hasOwn(HERA_ERROR_CATALOG, u)) {
    return true;
  }
  return u.endsWith("_unconfigured") || u.endsWith("_invalid_config") || u.endsWith("_unavailable");
}

// node_modules/@sibylline-labs/hera/dist/core/errors/domain-code.js
var HERA_DOMAIN_CODE_PATTERN = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

// node_modules/@sibylline-labs/hera/dist/core/errors/field-rules.js
var SECRET_FIELD_KEY = /token|secret|key|authorization|password|cookie|credential/i;
var REDACTED_FIELD = "[REDACTED]";
var UNREADABLE_FIELD = "[UNREADABLE]";
var TRUNCATED_FIELD = "[TRUNCATED]";
function isNestedSecretName(name) {
  return typeof name === "string" && name !== "key" && name !== "keys" && SECRET_FIELD_KEY.test(name);
}
function setOwn(target, name, value) {
  Object.defineProperty(target, name, {
    value,
    enumerable: true,
    configurable: true,
    writable: true
  });
}

// node_modules/@sibylline-labs/hera/dist/core/errors/mask-nested.js
var MAX_DEPTH = 200;
var MAX_MEMBERS = 1e5;
function containerKind(value) {
  if (isRedacted(value) || ArrayBuffer.isView(value)) {
    return;
  }
  if (value instanceof Error) {
    return "error";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  if (value instanceof Map) {
    return "map";
  }
  return value instanceof Set ? "set" : "record";
}
function makeNode(value, kind, depth) {
  return {
    value,
    kind,
    depth,
    members: [],
    holders: [],
    length: 0,
    scanned: false,
    held: false,
    viewAsked: false,
    mustCopy: false
  };
}
function emptyCopy(node) {
  switch (node.kind) {
    case "array":
      return new Array(node.length);
    case "map":
      return new Map;
    case "set":
      return new Set;
    default:
      return {};
  }
}

class FieldGraph {
  nodes = new Map;
  pending = [];
  root;
  budget = MAX_MEMBERS;
  constructor(raw, out) {
    this.root = { ...makeNode(raw, "record", 0), scanned: true, viewAsked: true, mustCopy: true, copy: out };
    this.nodes.set(raw, this.root);
  }
  add(name, member) {
    this.hold(this.root, name, member);
  }
  finish() {
    for (const node of this.pending) {
      this.read(node);
    }
    const changed = [...this.nodes.values()].filter((node) => node.mustCopy);
    for (const node of changed) {
      node.copy ??= emptyCopy(node);
      for (const holder of node.holders) {
        if (!holder.mustCopy) {
          holder.mustCopy = true;
          changed.push(holder);
        }
      }
    }
    for (const node of changed) {
      this.fill(node);
    }
  }
  hold(holder, name, member) {
    holder.members.push([name, this.enter(holder, member, true)]);
  }
  mark(node, name, marker) {
    node.mustCopy = true;
    node.members.push([name, marker]);
  }
  enter(holder, value, held) {
    if (typeof value !== "object" || value === null) {
      return value;
    }
    let node = this.nodes.get(value);
    if (node === undefined) {
      let kind;
      try {
        kind = containerKind(value);
      } catch {
        holder.mustCopy = true;
        return UNREADABLE_FIELD;
      }
      if (kind === undefined) {
        return value;
      }
      if (holder.depth >= MAX_DEPTH || this.budget <= 0) {
        holder.mustCopy = true;
        return TRUNCATED_FIELD;
      }
      this.budget -= 1;
      node = makeNode(value, kind, holder.depth + 1);
      node.held = held;
      this.nodes.set(value, node);
      this.pending.push(node);
    } else if (held && !node.held) {
      node.held = true;
      this.pending.push(node);
    }
    node.holders.push(holder);
    return value;
  }
  read(node) {
    try {
      if (!node.scanned) {
        node.scanned = true;
        this.scan(node);
      }
      if (node.held && !node.viewAsked && node.marker === undefined) {
        node.viewAsked = true;
        this.askView(node);
      }
    } catch {
      node.marker = UNREADABLE_FIELD;
      node.mustCopy = true;
    }
  }
  askView(node) {
    const { toJSON } = node.value;
    if (node.kind === "error" || typeof toJSON !== "function") {
      return;
    }
    const answer = toJSON.call(node.value, "");
    if (answer !== node.value) {
      node.view = { answer: this.enter(node, answer, false) };
    }
  }
  scan(node) {
    const { value } = node;
    if (node.kind === "map") {
      for (const [k, v] of Map.prototype.entries.call(value)) {
        if (!this.spend(node, 1))
          return;
        if (isNestedSecretName(k))
          this.mark(node, k, REDACTED_FIELD);
        else
          this.hold(node, this.enter(node, k, true), v);
      }
      return;
    }
    if (node.kind === "set") {
      for (const item of Set.prototype.values.call(value)) {
        if (!this.spend(node, 1))
          return;
        this.hold(node, undefined, item);
      }
      return;
    }
    if (node.kind === "array") {
      const { length } = value;
      if (!Number.isInteger(length) || length < 0)
        throw new RangeError("unreadable length");
      if (!this.spend(node, length))
        return;
      node.length = length;
      for (let i = 0;i < node.length; i += 1) {
        this.scanProperty(node, i);
      }
      return;
    }
    const names = Object.keys(value);
    if (!this.spend(node, names.length))
      return;
    for (const name of names) {
      if (isNestedSecretName(name))
        this.mark(node, name, REDACTED_FIELD);
      else
        this.scanProperty(node, name);
    }
  }
  spend(node, count) {
    if (count > this.budget) {
      node.marker = TRUNCATED_FIELD;
      node.mustCopy = true;
      return false;
    }
    this.budget -= count;
    return true;
  }
  scanProperty(node, name) {
    try {
      const property = Object.getOwnPropertyDescriptor(node.value, name);
      if (property === undefined)
        return;
      this.hold(node, name, property.get === undefined ? property.value : Reflect.get(node.value, name));
    } catch {
      this.mark(node, name, UNREADABLE_FIELD);
    }
  }
  resolve(value, asView = true) {
    if (typeof value === "function")
      return;
    if (typeof value !== "object" || value === null)
      return value;
    const node = this.nodes.get(value);
    if (node === undefined || !node.mustCopy)
      return value;
    if (node.marker !== undefined)
      return node.marker;
    if (node.kind === "error")
      return;
    return asView && node.view !== undefined ? this.resolve(node.view.answer, false) : node.copy;
  }
  fill(node) {
    const { copy } = node;
    for (const [name, member] of node.members) {
      const masked = this.resolve(member);
      if (Array.isArray(copy)) {
        copy[name] = masked;
        continue;
      }
      const dropped = masked === undefined && member !== undefined;
      if (dropped || node === this.root && this.isError(member))
        continue;
      if (copy instanceof Set)
        copy.add(masked);
      else if (!(copy instanceof Map))
        setOwn(copy, name, masked);
      else if (name === undefined || this.resolve(name) !== undefined)
        copy.set(this.resolve(name), masked);
    }
  }
  isError(value) {
    return typeof value === "object" && value !== null && this.nodes.get(value)?.kind === "error";
  }
}

// node_modules/@sibylline-labs/hera/dist/core/errors/sanitizers.js
var RESERVED_ENVELOPE_KEYS = new Set([
  "type",
  "title",
  "detail",
  "instance",
  "_tag",
  "ok",
  "error",
  "code",
  "status",
  "httpStatus",
  "message",
  "publicMessage",
  "request_id",
  "requestId",
  "retry_after",
  "retryAfter",
  "issues",
  "fields",
  "cause",
  "stack",
  "name"
]);
var DROPPED_FIELDS = new Set([
  "_tag",
  "cause",
  "stack",
  "message",
  "publicMessage"
]);
function sanitizeErrorFields(raw) {
  if (raw === undefined) {
    return;
  }
  const out = {};
  const graph = new FieldGraph(raw, out);
  for (const name of ownNames(raw)) {
    if (DROPPED_FIELDS.has(name)) {
      continue;
    }
    const value = SECRET_FIELD_KEY.test(name) ? REDACTED_FIELD : readField(raw, name);
    if (value !== undefined && typeof value !== "symbol") {
      graph.add(name, value);
    }
  }
  graph.finish();
  return Object.keys(out).length > 0 ? out : undefined;
}
function ownNames(raw) {
  try {
    return Object.keys(raw);
  } catch {
    return [];
  }
}
function readField(raw, name) {
  try {
    return raw[name];
  } catch {
    return UNREADABLE_FIELD;
  }
}

// node_modules/@sibylline-labs/hera/dist/core/errors/types.js
var HERA_PROBLEM_TYPE_PREFIX = "urn:hera:error:";
var HERA_PROBLEM_CONTENT_TYPE = "application/problem+json; charset=utf-8";
var HeraDefinedErrorTypeId = Symbol.for("@sibylline-labs/hera/HeraDefinedError");

// node_modules/@sibylline-labs/hera/dist/core/errors/converters.js
function readMember(u, name) {
  if (typeof u !== "object" || u === null) {
    return;
  }
  try {
    return u[name];
  } catch {
    return;
  }
}
function isHeraErrorInstance(u) {
  return readMember(u, "_tag") === "HeraError";
}
function isDefinedHeraError(u) {
  return readMember(u, HeraDefinedErrorTypeId) === HeraDefinedErrorTypeId;
}
function isAnyHeraError(u) {
  return isHeraErrorInstance(u) || isDefinedHeraError(u);
}
function shapeFromSchemaError(err, publicMessage = "Invalid request payload", code = "invalid_request") {
  return {
    code,
    httpStatus: 400,
    publicMessage,
    issues: err.issues,
    cause: err
  };
}
function shapeFromConfigError(err) {
  return {
    code: err.errorCode,
    httpStatus: 503,
    publicMessage: err.message,
    ...err.issues.length > 0 ? { issues: err.issues } : {},
    cause: err
  };
}
function normalizeToHeraError(error, options, makeHeraError) {
  const reqOpts = options?.requestId !== undefined ? { requestId: options.requestId } : undefined;
  if (isHeraErrorInstance(error)) {
    return error;
  }
  if (isDefinedHeraError(error)) {
    return error.toHeraError(reqOpts);
  }
  if (readMember(error, "_tag") === "HeraConfigError") {
    return makeHeraError(shapeFromConfigError(error));
  }
  if (readMember(error, "_tag") === "HeraSchemaError") {
    return makeHeraError(shapeFromSchemaError(error));
  }
  return makeHeraError({
    code: "internal_unavailable",
    httpStatus: 503,
    publicMessage: resolveCatalogPublicMessage("internal_unavailable", 503),
    ...reqOpts ?? {}
  });
}
function defineHeraErrorClass(tag, options, makeHeraError, renderResponse) {
  const resolvedStatus = options.status ?? resolveCatalogStatus(options.code);
  const resolvedPublicMessage = options.publicMessage ?? resolveCatalogPublicMessage(options.code, resolvedStatus);
  const fieldSchemas = options.fields ?? {};
  const fieldKeys = Object.keys(fieldSchemas);
  const TaggedBase = TaggedError3()(tag, fieldSchemas);

  class DefinedHeraError extends TaggedBase {
    static [HeraDefinedErrorTypeId] = HeraDefinedErrorTypeId;
    static _tag = tag;
    static code = options.code;
    static status = resolvedStatus;
    static httpStatus = resolvedStatus;
    static publicMessage = resolvedPublicMessage;
    static is(u) {
      return isDefinedHeraError(u) && u._tag === tag && u.code === options.code;
    }
    get [HeraDefinedErrorTypeId]() {
      return HeraDefinedErrorTypeId;
    }
    get code() {
      return options.code;
    }
    get status() {
      return resolvedStatus;
    }
    get httpStatus() {
      return resolvedStatus;
    }
    get publicMessage() {
      return resolvedPublicMessage;
    }
    get message() {
      return resolvedPublicMessage;
    }
    get definedFields() {
      if (fieldKeys.length === 0) {
        return;
      }
      const raw = {};
      const selfRecord = this;
      for (const key of fieldKeys) {
        if (key in selfRecord && selfRecord[key] !== undefined) {
          raw[key] = selfRecord[key];
        }
      }
      return sanitizeErrorFields(raw);
    }
    toHeraError(opts) {
      const selfRecord = this;
      const retryAfter = typeof selfRecord.retryAfter === "number" ? selfRecord.retryAfter : typeof selfRecord.retry_after === "number" ? selfRecord.retry_after : undefined;
      const reqId = opts?.requestId ?? (typeof selfRecord.requestId === "string" ? selfRecord.requestId : undefined);
      const definedFields = this.definedFields;
      return makeHeraError({
        code: options.code,
        httpStatus: resolvedStatus,
        publicMessage: resolvedPublicMessage,
        ...reqId !== undefined ? { requestId: reqId } : {},
        ...retryAfter !== undefined ? { retryAfter } : {},
        ...definedFields !== undefined ? { fields: definedFields } : {}
      });
    }
    toProblemDetails(opts) {
      return this.toHeraError(opts).toProblemDetails(opts);
    }
    toResponse(opts) {
      return renderResponse(this, opts);
    }
    toJSON() {
      return this.toProblemDetails();
    }
  }
  return DefinedHeraError;
}

// node_modules/@sibylline-labs/hera/dist/core/errors/registry.js
function assertDomainCodeSpecs(service, spec) {
  for (const [code, entry] of Object.entries(spec)) {
    if (!HERA_DOMAIN_CODE_PATTERN.test(code)) {
      throw new Error(`HeraError.codes(${service}): "${code}" is not a lower snake_case code`);
    }
    if (isHeraErrorCode(code)) {
      throw new Error(`HeraError.codes(${service}): "${code}" collides with a Hera catalog code or template suffix`);
    }
    if (!isHeraErrorStatus(entry?.status)) {
      throw new Error(`HeraError.codes(${service}): "${code}" declares a status outside HeraErrorStatus`);
    }
  }
}
function makeHeraErrorCodeRegistry(service, spec, makeHeraError, renderResponse) {
  assertDomainCodeSpecs(service, spec);
  const entries = Object.freeze(Object.fromEntries(Object.entries(spec).map(([code, entry]) => [
    code,
    Object.freeze({
      code,
      status: entry.status,
      publicMessage: entry.publicMessage ?? resolveCatalogPublicMessage(code, entry.status)
    })
  ])));
  const resolve = (code) => Object.hasOwn(entries, code) ? entries[code] : undefined;
  const mustResolve = (code) => {
    const entry = resolve(code);
    if (entry === undefined) {
      throw new Error(`HeraError.codes(${service}): "${code}" is not declared`);
    }
    return entry;
  };
  return {
    service,
    codes: Object.freeze(Object.fromEntries(Object.keys(entries).map((code) => [code, code]))),
    resolve,
    has: (u) => typeof u === "string" && resolve(u) !== undefined,
    status: (code) => mustResolve(code).status,
    define: (tag, options) => {
      const entry = mustResolve(options.code);
      return defineHeraErrorClass(tag, {
        code: entry.code,
        status: entry.status,
        publicMessage: options.publicMessage ?? entry.publicMessage,
        ...options.fields !== undefined ? { fields: options.fields } : {}
      }, makeHeraError, renderResponse);
    },
    make: (code, options) => {
      const entry = mustResolve(code);
      return makeHeraError({
        ...options,
        code: entry.code,
        httpStatus: entry.status,
        publicMessage: options?.publicMessage ?? entry.publicMessage
      });
    }
  };
}

// node_modules/@sibylline-labs/hera/dist/core/errors/problem-body.js
var CIRCULAR_FIELD = "[Circular]";
var MAX_WRITTEN_MEMBERS = 500000;
function makeProblemReplacer() {
  const path = [];
  const open = new Set;
  let written = 0;
  return function(name, value) {
    written += 1;
    if (written > MAX_WRITTEN_MEMBERS) {
      throw new RangeError("problem body too large");
    }
    if (isNestedSecretName(name) && value !== undefined) {
      return REDACTED_FIELD;
    }
    if (typeof value === "bigint" || value instanceof BigInt) {
      return String(value);
    }
    if (typeof value !== "object" || value === null) {
      return value;
    }
    if (listLength(value) > MAX_WRITTEN_MEMBERS) {
      return TRUNCATED_FIELD;
    }
    while (path.length > 0 && path[path.length - 1] !== this) {
      open.delete(path.pop());
    }
    if (open.has(value)) {
      return CIRCULAR_FIELD;
    }
    path.push(value);
    open.add(value);
    return value;
  };
}
function listLength(value) {
  if (Array.isArray(value)) {
    return value.length;
  }
  return ArrayBuffer.isView(value) ? value.byteLength : 0;
}
function toBody(problem) {
  if (problem.fields === undefined) {
    return problem;
  }
  const fields = {};
  const extras = {};
  for (const [name, value] of Object.entries(problem.fields)) {
    const shown = SECRET_FIELD_KEY.test(name) ? REDACTED_FIELD : value;
    setOwn(fields, name, shown);
    if (!RESERVED_ENVELOPE_KEYS.has(name)) {
      setOwn(extras, name, shown);
    }
  }
  return { ...problem, fields, ...extras };
}
function stringifyProblem(problem) {
  try {
    return JSON.stringify(toBody(problem), makeProblemReplacer());
  } catch {
    const { fields: _fields, issues: _issues, ...closed } = problem;
    return JSON.stringify(closed);
  }
}

// node_modules/@sibylline-labs/hera/dist/core/errors/problem-details.js
function buildProblemDetails(source, options) {
  const reqId = options?.requestId ?? source.requestId;
  return {
    type: `${HERA_PROBLEM_TYPE_PREFIX}${source.code}`,
    title: resolveCatalogPublicMessage(source.code, source.httpStatus),
    status: source.httpStatus,
    detail: source.publicMessage,
    code: source.code,
    ...source.issues !== undefined ? { issues: source.issues } : {},
    ...reqId !== undefined ? { request_id: reqId } : {},
    ...source.retryAfter !== undefined ? { retry_after: source.retryAfter } : {},
    ...source.fields !== undefined ? { fields: source.fields } : {}
  };
}
function serializeProblemResponse(problem, options) {
  const headers = new Headers({
    "content-type": HERA_PROBLEM_CONTENT_TYPE,
    "cache-control": "no-store"
  });
  if (problem.status === 401) {
    headers.set("www-authenticate", "Bearer");
  }
  if (problem.retry_after !== undefined) {
    headers.set("retry-after", String(Math.max(1, Math.ceil(problem.retry_after))));
  }
  if (problem.request_id !== undefined) {
    headers.set("x-request-id", problem.request_id);
  }
  if (options?.headers !== undefined) {
    for (const [k, v] of Object.entries(options.headers)) {
      headers.set(k, v);
    }
  }
  return new Response(stringifyProblem(problem), {
    status: problem.status,
    headers
  });
}

// node_modules/@sibylline-labs/hera/dist/core/errors/hera-error.js
var BaseHeraError = TaggedError2("HeraError");
function createStatusError(defaultCode, httpStatus, publicMessage, options) {
  return new HeraError({
    code: options?.code ?? defaultCode,
    httpStatus,
    publicMessage: options?.publicMessage ?? publicMessage,
    ...options?.requestId !== undefined ? { requestId: options.requestId } : {},
    ...options?.retryAfter !== undefined ? { retryAfter: options.retryAfter } : {},
    ...options?.fields !== undefined ? { fields: options.fields } : {},
    ...options?.issues !== undefined ? { issues: options.issues } : {},
    ...options?.cause !== undefined ? { cause: options.cause } : {}
  });
}

class HeraError extends BaseHeraError {
  constructor(props) {
    const resolvedPublic = props.publicMessage ?? resolveCatalogPublicMessage(props.code, props.httpStatus);
    const sanitizedFields = sanitizeErrorFields(props.fields);
    super({
      code: props.code,
      httpStatus: props.httpStatus,
      publicMessage: resolvedPublic,
      message: props.message ?? resolvedPublic,
      ...props.requestId !== undefined ? { requestId: props.requestId } : {},
      ...props.retryAfter !== undefined ? { retryAfter: props.retryAfter } : {},
      ...sanitizedFields !== undefined ? { fields: sanitizedFields } : {},
      ...props.issues !== undefined ? { issues: props.issues } : {},
      ...props.cause !== undefined ? { cause: props.cause } : {}
    });
  }
  get status() {
    return this.httpStatus;
  }
  toProblemDetails(options) {
    return buildProblemDetails(this, options);
  }
  toResponse(options) {
    return HeraError.toResponse(this, options);
  }
  toJSON() {
    return this.toProblemDetails();
  }
  static is(u) {
    return isHeraErrorInstance(u);
  }
  static isDefinedError(u) {
    return isDefinedHeraError(u);
  }
  static isAny(u) {
    return isAnyHeraError(u);
  }
  static define(tag, options) {
    return defineHeraErrorClass(tag, options, (shape) => new HeraError(shape), (err, opts) => HeraError.toResponse(err, opts));
  }
  static codes(service, spec) {
    return makeHeraErrorCodeRegistry(service, spec, (shape) => new HeraError(shape), (err, opts) => HeraError.toResponse(err, opts));
  }
  static toResponse(error, options) {
    const normalized = normalizeToHeraError(error, options, (shape) => new HeraError(shape));
    const reqOpts = options?.requestId !== undefined ? { requestId: options.requestId } : undefined;
    return serializeProblemResponse(normalized.toProblemDetails(reqOpts), options);
  }
  static badRequest(publicMessage = "Bad request", options) {
    return createStatusError("bad_request", 400, publicMessage, options);
  }
  static unauthorized(publicMessage = "Unauthorized", options) {
    return createStatusError("unauthorized", 401, publicMessage, options);
  }
  static paymentRequired(publicMessage = "Organization entitlement has lapsed", options) {
    return createStatusError("entitlement_lapsed", 402, publicMessage, options);
  }
  static forbidden(publicMessage = "Forbidden", options) {
    return createStatusError("forbidden", 403, publicMessage, options);
  }
  static notFound(publicMessage = "Not found", options) {
    return createStatusError("not_found", 404, publicMessage, options);
  }
  static methodNotAllowed(publicMessage = "HTTP method not allowed", options) {
    return createStatusError("method_not_allowed", 405, publicMessage, options);
  }
  static conflict(publicMessage = "Conflict", options) {
    return createStatusError("conflict", 409, publicMessage, options);
  }
  static preconditionFailed(publicMessage = "Precondition failed", options) {
    return createStatusError("precondition_failed", 412, publicMessage, options);
  }
  static payloadTooLarge(publicMessage = "Request payload exceeds maximum size", options) {
    return createStatusError("payload_too_large", 413, publicMessage, options);
  }
  static unprocessable(publicMessage = "Unprocessable entity", options) {
    return createStatusError("unprocessable_entity", 422, publicMessage, options);
  }
  static rateLimited(publicMessage = "Rate limit exceeded", options) {
    return createStatusError("rate_limited", 429, publicMessage, options);
  }
  static internal(publicMessage = "Internal server error", options) {
    return createStatusError("internal_error", 500, publicMessage, options);
  }
  static badGateway(publicMessage = "Bad gateway", options) {
    return createStatusError("bad_gateway", 502, publicMessage, options);
  }
  static serviceUnavailable(publicMessage = "Service unavailable", options) {
    return createStatusError("service_unavailable", 503, publicMessage, options);
  }
  static fromSchemaError(err, publicMessage = "Invalid request payload", code = "invalid_request") {
    return new HeraError(shapeFromSchemaError(err, publicMessage, code));
  }
  static fromConfigError(err) {
    return new HeraError(shapeFromConfigError(err));
  }
}

// node_modules/@sibylline-labs/hera/dist/core/http/problem-response.js
function toProblemResponse(error, init) {
  const heraError = isHeraSchemaError(error) ? HeraError.fromSchemaError(error) : error;
  const headers = {};
  new Headers(init?.headers).forEach((value, key) => {
    headers[key] = value;
  });
  return HeraError.toResponse(heraError, { headers });
}

// node_modules/@sibylline-labs/hera/dist/core/http/exchange.js
var TIMEOUT_REASON = Symbol.for("@sibylline-labs/hera/HeraHttpTimeout");
function toFetchRedirect(redirect) {
  return redirect === "refuse" || redirect === "error" ? "manual" : redirect;
}
function closeUpgradeSocket(res) {
  const ws = res.webSocket;
  if (ws === null || ws === undefined) {
    return;
  }
  try {
    ws.accept?.();
  } catch {}
  try {
    ws.close?.(1000);
  } catch {}
}
function cancelBody(res) {
  res.body?.cancel().catch(() => {});
}
var EMPTY_BODY = {
  bytes: new Uint8Array(0),
  truncated: false,
  byteLength: 0
};
function exchange(options, finish) {
  const method = options.method ?? "GET";
  const url = options.url;
  const timeoutMs = options.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  const onMaxBytes = options.onMaxBytes ?? "fail";
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const nowFn = options.nowMs ?? Date.now;
  return acquireUseRelease2(sync2(() => {
    const controller = new AbortController;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort(TIMEOUT_REASON);
    }, timeoutMs);
    return {
      controller,
      isTimedOut: () => timedOut || controller.signal.reason === TIMEOUT_REASON,
      cleanup: () => {
        clearTimeout(timer);
        if (!controller.signal.aborted) {
          controller.abort();
        }
      }
    };
  }), (state) => gen2(function* () {
    const { serialized, isJson } = serializeRequestBody(options.body);
    const headers = buildRequestHeaders(options.headers, isJson);
    const fetchRedirect = toFetchRedirect(options.redirect);
    const res = yield* tryPromise2({
      try: () => fetchImpl(url, {
        method,
        headers,
        ...serialized !== undefined ? { body: serialized } : {},
        ...fetchRedirect !== undefined ? { redirect: fetchRedirect } : {},
        signal: state.controller.signal
      }),
      catch: (cause) => state.isTimedOut() ? makeTimeoutHttpError(url, method, timeoutMs) : makeNetworkHttpError(url, method, cause)
    });
    const isRedirect = isRedirectResponse(res);
    if (options.redirect === "manual" && options.allowRedirect === true && options.schema === undefined && isRedirect) {
      cancelBody(res);
      return yield* finish({ url, method, res, body: EMPTY_BODY });
    }
    if ((options.redirect === "refuse" || options.redirect === "error" || options.redirect === "manual") && isRedirect) {
      cancelBody(res);
      return yield* makeRedirectRefusedHttpError(url, method, res.status);
    }
    if (res.status >= 100 && res.status < 200) {
      closeUpgradeSocket(res);
      cancelBody(res);
      return yield* makeStatusHttpError(url, method, res.status, "");
    }
    const contentLengthHeader = res.headers.get("content-length");
    if (onMaxBytes === "fail" && contentLengthHeader !== null) {
      const declaredBytes = Number(contentLengthHeader);
      if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
        cancelBody(res);
        return yield* makePayloadTooLargeHttpError(url, method, res.status, maxBytes);
      }
    }
    const body = yield* tryPromise2({
      try: () => readBytesBounded(res.body, maxBytes, state.controller.signal),
      catch: (cause) => state.isTimedOut() ? makeTimeoutHttpError(url, method, timeoutMs) : makeNetworkHttpError(url, method, cause, res.status)
    });
    const text = () => new TextDecoder().decode(body.bytes);
    if (res.status === 429) {
      const nowMs = nowFn();
      const fromHeader = parseRetryAfter(res.headers.get("retry-after"), nowMs);
      const resolved = fromHeader.retryAfterSeconds !== null ? fromHeader : extractBodyRetryAfter(text(), nowMs);
      return yield* makeRateLimitedHttpError(url, method, resolved, text());
    }
    if (body.truncated && onMaxBytes === "fail") {
      return yield* makePayloadTooLargeHttpError(url, method, res.status, maxBytes, text());
    }
    if (res.status < 200 || res.status >= 300) {
      return yield* makeStatusHttpError(url, method, res.status, text());
    }
    return yield* finish({ url, method, res, body });
  }), (state) => sync2(() => state.cleanup()));
}

// node_modules/@sibylline-labs/hera/dist/core/http/connection-pages.js
function upstream(reason, fields) {
  return new HeraError({
    code: "upstream_error",
    httpStatus: 502,
    message: `GraphQL connection read failed: ${reason}`,
    fields: { reason, ...fields }
  });
}
function connectionPages(options) {
  const { page, maxPages } = options;
  return gen2(function* () {
    if (!Number.isInteger(maxPages) || maxPages < 1) {
      return yield* new HeraError({
        code: "internal_error",
        httpStatus: 500,
        message: "connectionPages maxPages must be a positive integer",
        fields: { reason: "invalid_max_pages" }
      });
    }
    const nodes = [];
    let after = null;
    for (let index = 0;index < maxPages; index++) {
      const read = yield* page(after, index);
      const hasNextPage = read.pageInfo?.hasNextPage;
      if (typeof hasNextPage !== "boolean") {
        return yield* upstream("missing_page_info", { page: index });
      }
      nodes.push(...read.nodes);
      if (!hasNextPage)
        return nodes;
      const cursor = read.pageInfo?.endCursor;
      if (typeof cursor !== "string" || cursor.length === 0) {
        return yield* upstream("missing_end_cursor", { page: index });
      }
      after = cursor;
    }
    return yield* upstream("truncated", { maxPages });
  });
}

// node_modules/@sibylline-labs/hera/dist/core/http/create-once.js
function isRateLimited(error) {
  if (RateLimitedError.is(error))
    return true;
  if (error instanceof HeraHttpError) {
    return error.graphqlErrors?.some((e) => e.code === "RATELIMITED") === true;
  }
  return HeraError.is(error) && error.httpStatus === 429;
}
function createOnce(options) {
  const definitive = options.definitive ?? isRateLimited;
  const owns = options.owns ?? (() => true);
  return options.create.pipe(map4((value) => ({ _tag: "Created", value })), catch_2((error) => {
    if (definitive(error))
      return fail6(error);
    return options.find.pipe(flatMap2((found) => {
      if (found === null)
        return fail6(error);
      if (!owns(found)) {
        return fail6(new HeraError({ code: "conflict", httpStatus: 409, cause: error }));
      }
      return succeed5({ _tag: "Found", value: found });
    }));
  }));
}

// node_modules/@sibylline-labs/hera/dist/core/http/graphql-errors.js
var MAX_GRAPHQL_ERRORS = 20;
var MAX_GRAPHQL_ERROR_MESSAGE_CHARS = 500;
var isRecord11 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function toEntry(raw) {
  if (!isRecord11(raw)) {
    return { message: "(no message)" };
  }
  const message = typeof raw.message === "string" ? raw.message.slice(0, MAX_GRAPHQL_ERROR_MESSAGE_CHARS) : "(no message)";
  const path = Array.isArray(raw.path) && raw.path.every((p) => typeof p === "string" || typeof p === "number") ? raw.path : undefined;
  const code = isRecord11(raw.extensions) ? raw.extensions.code : undefined;
  return {
    message,
    ...path !== undefined ? { path } : {},
    ...typeof code === "string" ? { code } : {}
  };
}
function extractGraphqlErrors(errors) {
  if (errors === undefined || errors === null) {
    return null;
  }
  if (!Array.isArray(errors)) {
    return [{ message: "(errors is not a list)" }];
  }
  if (errors.length === 0) {
    return null;
  }
  return errors.slice(0, MAX_GRAPHQL_ERRORS).map(toEntry);
}

// node_modules/@sibylline-labs/hera/dist/core/http/graphql-body-errors.js
var isRecord12 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function graphqlErrorsInBody(body) {
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    return null;
  }
  if (!isRecord12(parsed) || !Array.isArray(parsed.errors)) {
    return null;
  }
  return extractGraphqlErrors(parsed.errors);
}

// node_modules/@sibylline-labs/hera/dist/core/http/graphql.js
function authorizationHeader(auth) {
  if ("bearer" in auth) {
    return make5(`Bearer ${value2(auth.bearer)}`);
  }
  return auth.authorization;
}
var isRecord13 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function withBodyGraphqlErrors(error) {
  if (!HeraHttpError.is(error) || error.reason !== "HttpStatusError" || error.graphqlErrors !== undefined || !error.body) {
    return error;
  }
  const graphqlErrors = graphqlErrorsInBody(error.body);
  if (graphqlErrors === null) {
    return error;
  }
  return new HeraHttpError({
    reason: error.reason,
    slug: error.slug,
    url: error.url,
    method: error.method,
    ...error.status !== undefined ? { status: error.status } : {},
    body: error.body,
    graphqlErrors
  });
}
function graphql(options) {
  const request = {
    url: options.url,
    method: "POST",
    headers: {
      ...options.headers,
      ...options.auth !== undefined ? { authorization: authorizationHeader(options.auth) } : {},
      accept: "application/json"
    },
    redirect: "manual",
    allowRedirect: true,
    body: {
      query: options.query,
      ...options.variables !== undefined ? { variables: options.variables } : {},
      ...options.operationName !== undefined ? { operationName: options.operationName } : {}
    },
    timeoutMs: options.timeoutMs,
    maxBytes: options.maxBytes,
    fetch: options.fetch
  };
  const exchanged = exchange(request, ({ url, method, res, body }) => {
    if (isRedirectResponse(res)) {
      return fail6(makeStatusHttpError(url, method, res.status, ""));
    }
    let parsed;
    try {
      parsed = JSON.parse(new TextDecoder().decode(body.bytes));
    } catch (cause) {
      return fail6(makeDecodeHttpError(url, method, res.status, cause));
    }
    if (!isRecord13(parsed)) {
      return fail6(makeDecodeHttpError(url, method, res.status, "GraphQL reply is not a JSON object"));
    }
    const errors = extractGraphqlErrors(parsed.errors);
    if (errors !== null) {
      return fail6(makeGraphqlHttpError(url, method, res.status, errors));
    }
    const decoded = decodeResult(options.schema, parsed.data ?? null);
    if (decoded._tag === "Failure") {
      return fail6(makeDecodeHttpError(url, method, res.status, decoded.failure, decoded.failure.issues));
    }
    return succeed5({
      status: res.status,
      headers: res.headers,
      data: decoded.success
    });
  });
  return mapError2(exchanged, withBodyGraphqlErrors);
}

// node_modules/@sibylline-labs/hera/dist/core/http/raw.js
function raw(value, options) {
  const body = JSON.stringify(value);
  if (body === undefined) {
    throw new TypeError("HeraHttp.raw: value has no JSON representation");
  }
  return new Response(body, {
    status: options?.status ?? 200,
    headers: {
      "content-type": "application/json",
      "cache-control": options?.cacheControl ?? "no-store"
    }
  });
}

// node_modules/@sibylline-labs/hera/dist/core/http/refusal-read.js
var UNEXPECTED_RESPONSE = "unexpected_response";
var IDENTIFIER = /^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/;
var decodeIssue = decodeUnknownOption2(Struct({
  path: ArraySchema(Union2([String5, Number5])),
  code: String5,
  expected: String5,
  message: optional2(String5)
}));
function isRecord14(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function asIdentifier(value) {
  return typeof value === "string" && IDENTIFIER.test(value) ? value : undefined;
}
function asText(value) {
  return typeof value === "string" && value !== "" ? make5(value) : undefined;
}
function asIssues(value) {
  if (!Array.isArray(value))
    return;
  const issues = value.flatMap((entry) => toArray(decodeIssue(entry)));
  return issues.length > 0 ? make5(issues) : undefined;
}
function asSeconds(value) {
  if (typeof value !== "number" || value < 0)
    return;
  const seconds = Math.ceil(value);
  return Number.isSafeInteger(seconds) ? seconds : undefined;
}
function namedBy(body) {
  const legacy = isRecord14(body.error) ? body.error : {};
  const legacyCode = asIdentifier(legacy.code);
  if (legacyCode !== undefined)
    return { code: legacyCode, detail: asText(legacy.message) };
  const code = asIdentifier(body.code);
  if (code === undefined)
    return;
  return {
    code,
    reason: asIdentifier(body.reason),
    detail: asText(body.detail),
    issues: asIssues(body.issues)
  };
}
function toRefusal(response, read) {
  const body = getOrUndefined(read);
  const sent = isRecord14(body) ? body : {};
  const { code, reason, detail, issues } = namedBy(sent) ?? { code: UNEXPECTED_RESPONSE };
  const requestId = asIdentifier(sent.request_id) ?? asIdentifier(response.headers.get("x-request-id"));
  const retryAfterSeconds = parseRetryAfter(response.headers.get("retry-after")).retryAfterSeconds ?? asSeconds(sent.retry_after);
  return {
    ok: false,
    status: response.status,
    code,
    ...reason === undefined ? {} : { reason },
    ...requestId === undefined ? {} : { requestId },
    ...retryAfterSeconds === undefined ? {} : { retryAfterSeconds },
    ...detail === undefined ? {} : { detail },
    ...issues === undefined ? {} : { issues }
  };
}
async function readJson2(response, maxBytes) {
  try {
    const { text, truncated } = await readTextBounded(response.body, maxBytes);
    if (truncated)
      return none2();
    return some2(text === "" ? undefined : JSON.parse(text));
  } catch {
    return none2();
  }
}
function assertCap(maxBytes, name) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new RangeError(`HeraHttp.${name}: maxBytes must be a positive safe integer`);
  }
}
async function readRefusal(response, options = {}) {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  assertCap(maxBytes, "readRefusal");
  return toRefusal(response, await readJson2(response, maxBytes));
}
async function readReply(response, options) {
  assertCap(options.maxBytes, "readReply");
  const read = await readJson2(response, options.maxBytes);
  if (!response.ok)
    return toRefusal(response, read);
  const refusal = toRefusal(response, none2());
  if (isNone2(read))
    return refusal;
  const decoded = decodeResult(options.schema, read.value);
  if (decoded._tag === "Success")
    return { ok: true, value: decoded.success };
  const { issues } = decoded.failure;
  return issues.length > 0 ? { ...refusal, issues: make5(issues) } : refusal;
}

// node_modules/@sibylline-labs/hera/dist/core/http/request-body.js
var FORM_MEDIA_TYPE = "application/x-www-form-urlencoded";
var HeraBodyReadErrorReasonSchema = Literals(["too_large", "malformed"]);

class HeraBodyReadError extends TaggedError3()("HeraBodyReadError", { reason: HeraBodyReadErrorReasonSchema }) {
  get message() {
    return this.reason === "too_large" ? "Request body is over the byte cap" : "Request body is malformed";
  }
}
var tooLarge = () => new HeraBodyReadError({ reason: "too_large" });
var malformed = () => new HeraBodyReadError({ reason: "malformed" });
function declaredOverCap(request, maxBytes) {
  const declared = request.headers.get("content-length");
  return declared !== null && Number(declared) > maxBytes;
}
function mediaTypeOf(request) {
  const header = request.headers.get("content-type") ?? "";
  return (header.split(";")[0] ?? "").trim().toLowerCase();
}
function readText(request, maxBytes) {
  if (maxBytes === undefined) {
    return tryPromise2({ try: () => request.text(), catch: malformed });
  }
  if (declaredOverCap(request, maxBytes))
    return fail6(tooLarge());
  return flatMap2(tryPromise2({
    try: () => readBytesBounded(request.body, maxBytes),
    catch: malformed
  }), (read) => read.truncated ? fail6(tooLarge()) : succeed5(new TextDecoder().decode(read.bytes)));
}
function parseJson2(text) {
  return try_2({
    try: () => {
      if (text.trim().length === 0)
        throw new Error("EMPTY_JSON_BODY");
      return JSON.parse(text);
    },
    catch: malformed
  });
}
function readRequestValue(request, options) {
  return gen2(function* () {
    const text = yield* readText(request, options.maxBytes);
    if (options.format === "json-or-form" && mediaTypeOf(request) === FORM_MEDIA_TYPE) {
      return Object.fromEntries(new URLSearchParams(text));
    }
    return yield* parseJson2(text);
  });
}
function isRecord15(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readBody(request, options) {
  if (!(Number.isInteger(options.maxBytes) && options.maxBytes > 0)) {
    return die3(new Error("HeraHttp.readBody: maxBytes must be a positive integer"));
  }
  return flatMap2(readRequestValue(request, options), (value) => isRecord15(value) ? succeed5(value) : fail6(malformed()));
}

// node_modules/effect/dist/Fiber.js
var join6 = fiberJoin;
var interrupt3 = fiberInterrupt;
var runIn = fiberRunIn;

// node_modules/effect/dist/Latch.js
var makeUnsafe3 = makeLatchUnsafe;
var make9 = makeLatch;

// node_modules/effect/dist/MutableList.js
var Empty = /* @__PURE__ */ Symbol.for("effect/MutableList/Empty");
var make10 = () => ({
  head: undefined,
  tail: undefined,
  length: 0
});
var compactHead = (self) => {
  const head = self.head;
  if (head.offset >= 1024 && head === self.tail && head.mutable && (head.array.length - head.offset) * 8 <= head.offset) {
    self.head = self.tail = {
      array: head.array.slice(head.offset),
      mutable: true,
      offset: 0,
      next: undefined
    };
  }
};
var emptyBucket = () => ({
  array: [],
  mutable: true,
  offset: 0,
  next: undefined
});
var append = (self, message) => {
  if (!self.tail) {
    self.head = self.tail = emptyBucket();
  } else if (!self.tail.mutable) {
    self.tail.next = emptyBucket();
    self.tail = self.tail.next;
  }
  self.tail.array.push(message);
  self.length++;
};
var clear = (self) => {
  self.head = self.tail = undefined;
  self.length = 0;
};
var takeNVoid = (self, n) => {
  n = normalize(n);
  if (n <= 0 || !self.head)
    return;
  n = Math.min(n, self.length);
  if (n === self.length && self.head?.offset === 0 && !self.head.next) {
    clear(self);
    return;
  }
  let count = 0;
  let chunk = self.head;
  while (chunk) {
    const size = chunk.array.length - chunk.offset;
    if (count + size > n) {
      chunk.offset += n - count;
      self.head = chunk;
      self.length -= n;
      compactHead(self);
      return;
    }
    count += size;
    chunk = chunk.next;
  }
  clear(self);
  return;
};
var take = (self) => {
  if (!self.head)
    return Empty;
  const message = self.head.array[self.head.offset];
  if (self.head.mutable)
    self.head.array[self.head.offset] = undefined;
  self.head.offset++;
  self.length--;
  if (self.head.offset === self.head.array.length) {
    if (self.head.next) {
      self.head = self.head.next;
    } else {
      clear(self);
    }
  } else {
    compactHead(self);
  }
  return message;
};

// node_modules/effect/dist/Queue.js
var TypeId11 = "~effect/Queue";
var EnqueueTypeId = "~effect/Queue/Enqueue";
var DequeueTypeId = "~effect/Queue/Dequeue";
var variance = {
  _A: identity2,
  _E: identity2
};
var QueueProto = {
  [TypeId11]: variance,
  [EnqueueTypeId]: variance,
  [DequeueTypeId]: variance,
  ...PipeInspectableProto,
  toJSON() {
    return {
      _id: "effect/Queue",
      state: this.state._tag,
      size: sizeUnsafe(this)
    };
  }
};
var make11 = (options) => withFiber((fiber) => {
  const self = Object.create(QueueProto);
  self.dispatcher = fiber.currentDispatcher;
  self.capacity = options?.capacity ?? Number.POSITIVE_INFINITY;
  self.strategy = options?.strategy ?? "suspend";
  self.messages = make10();
  self.scheduleRunning = false;
  self.state = {
    _tag: "Open",
    takers: new Set,
    offers: new Set,
    awaiters: new Set
  };
  return succeed3(self);
});
var bounded = (capacity) => make11({
  capacity
});
var offer = /* @__PURE__ */ dual(2, (self, message) => self.strategy === "suspend" ? offerOrWait(self, message) : suspend(() => offerUnsafe(self, message) ? exitTrue : exitFalse));
var offerUnsafe = (self, message) => {
  if (self.state._tag !== "Open") {
    return false;
  } else if (self.messages.length >= self.capacity) {
    if (self.capacity <= 0 && self.state.takers.size > (self.strategy === "sliding" ? 0 : self.messages.length)) {
      append(self.messages, message);
      if (self.strategy === "sliding") {
        takeNVoid(self.messages, self.messages.length - self.state.takers.size);
      }
      releaseTakers(self);
      return true;
    } else if (self.strategy === "sliding") {
      if (self.capacity > 0) {
        take(self.messages);
        append(self.messages, message);
      }
      return true;
    }
    return false;
  }
  append(self.messages, message);
  scheduleReleaseTaker(self);
  return true;
};
var failCause4 = /* @__PURE__ */ dual(2, (self, cause) => sync(() => failCauseUnsafe(self, cause)));
var failCauseUnsafe = (self, cause) => {
  if (self.state._tag !== "Open") {
    return false;
  }
  const exit = exitFailCause(cause);
  const fail = exitZipRight(exit, exitFailDone);
  if (self.state.offers.size === 0 && self.messages.length === 0) {
    finalize(self, fail);
    return true;
  }
  self.state = {
    ...self.state,
    _tag: "Closing",
    exit: fail
  };
  scheduleReleaseTaker(self);
  return true;
};
var shutdown = (self) => sync(() => shutdownUnsafe(self));
var shutdownUnsafe = (self) => {
  if (self.state._tag === "Done") {
    return false;
  }
  clear(self.messages);
  const offers = self.state.offers;
  finalize(self, self.state._tag === "Open" ? exitInterrupt2 : self.state.exit);
  for (const entry of offers) {
    resumeUnoffered(entry);
  }
  return true;
};
var take2 = /* @__PURE__ */ makePrimitive({
  op: "QueueTake",
  [evaluate](fiber) {
    const self = this[args];
    const exit = takeUnsafe(self);
    return exit !== undefined ? exit[evaluate](fiber) : andThen(awaitTake(self, () => canTake(self, 1)), take2(self));
  }
});
var takeUnsafe = (self) => {
  if (self.state._tag === "Done") {
    return self.state.exit;
  }
  if (self.messages.length > 0) {
    const message = take(self.messages);
    releaseCapacity(self);
    return exitSucceed(message);
  } else if (self.capacity <= 0 && self.state.offers.size > 0) {
    const message = takeOfferUnsafe(self.state.offers);
    releaseCapacity(self);
    return exitSucceed(message);
  }
  return;
};
var sizeUnsafe = (self) => self.state._tag === "Done" ? 0 : self.messages.length;
var exitFalse = /* @__PURE__ */ exitSucceed(false);
var exitTrue = /* @__PURE__ */ exitSucceed(true);
var exitFailDone = /* @__PURE__ */ exitFail(/* @__PURE__ */ Done());
var exitInterrupt2 = /* @__PURE__ */ exitInterrupt();
var releaseTakers = (self) => {
  if (self.state._tag === "Done" || self.state.takers.size === 0) {
    return;
  }
  for (const taker of self.state.takers) {
    if (!taker.ready())
      continue;
    self.state.takers.delete(taker);
    taker.resume(exitVoid);
    if (self.messages.length === 0) {
      break;
    }
  }
};
var scheduleReleaseTaker = (self) => {
  if (self.scheduleRunning || self.state._tag === "Done" || self.state.takers.size === 0) {
    return;
  }
  self.scheduleRunning = true;
  self.dispatcher.scheduleTask(() => {
    self.scheduleRunning = false;
    releaseTakers(self);
  }, 0);
};
var suspendTake = /* @__PURE__ */ makePrimitive({
  op: "QueueTake",
  [evaluate](fiber) {
    const effect = this[args]();
    return isExit(effect) ? effect[evaluate](fiber) : effect;
  }
});
var canTake = (self, min) => self.messages.length >= (self.state._tag === "Closing" ? 1 : Math.min(min, self.capacity || 1)) || self.capacity <= 0 && self.state._tag !== "Done" && self.state.offers.size > 0;
var awaitTake = (self, ready) => callbackNoSignal((resume) => {
  if (self.state._tag === "Done")
    return resume(self.state.exit);
  if (ready())
    return resume(exitVoid);
  const taker = {
    ready,
    resume
  };
  self.state.takers.add(taker);
  return sync(() => {
    if (self.state._tag !== "Done")
      self.state.takers.delete(taker);
  });
}, self);
var offerOrWait = (self, message) => callbackNoSignal((resume) => offerUnsafe(self, message) ? resume(exitTrue) : waitToOffer(self, {
  _tag: "Single",
  message,
  resume
}), self);
var waitToOffer = (self, entry) => {
  if (self.state._tag !== "Open")
    return resumeUnoffered(entry);
  const offers = self.state.offers;
  offers.add(entry);
  return sync(() => {
    if (self.state._tag === "Done")
      return;
    offers.delete(entry);
    if (self.state._tag === "Closing" && offers.size === 0 && self.messages.length === 0) {
      finalize(self, self.state.exit);
    }
  });
};
var resumeUnoffered = (entry) => entry._tag === "Single" ? entry.resume(exitFalse) : entry.resume(exitSucceed(entry.remaining.slice(entry.offset)));
var takeOfferUnsafe = (offers) => {
  const entry = offers.values().next().value;
  if (entry._tag === "Single") {
    offers.delete(entry);
    entry.resume(exitTrue);
    return entry.message;
  }
  const message = entry.remaining[entry.offset++];
  if (entry.offset === entry.remaining.length) {
    offers.delete(entry);
    entry.resume(exitSucceed([]));
  }
  return message;
};
var releaseCapacity = (self) => {
  if (self.state._tag === "Done") {
    return isDoneCause(self.state.exit.cause);
  } else if (self.state.offers.size === 0) {
    if (self.state._tag === "Closing" && self.messages.length === 0) {
      finalize(self, self.state.exit, true);
      return isDoneCause(self.state.exit.cause);
    }
    return false;
  }
  for (const entry of self.state.offers) {
    let n = self.capacity - self.messages.length;
    if (n <= 0)
      break;
    else if (entry._tag === "Single") {
      append(self.messages, entry.message);
      self.state.offers.delete(entry);
      entry.resume(exitTrue);
    } else {
      for (;entry.offset < entry.remaining.length; entry.offset++) {
        if (n === 0)
          return false;
        append(self.messages, entry.remaining[entry.offset]);
        n--;
      }
      self.state.offers.delete(entry);
      entry.resume(exitSucceed([]));
    }
    const state = self.state;
    if (state._tag === "Done") {
      return isDoneCause(state.exit.cause);
    }
  }
  return false;
};
var finalize = (self, exit, deferNotify = false) => {
  if (self.state._tag === "Done") {
    return;
  }
  const openState = self.state;
  self.state = {
    _tag: "Done",
    exit
  };
  if (openState.takers.size === 0 && openState.awaiters.size === 0)
    return;
  const notify = () => {
    for (const taker of openState.takers) {
      taker.resume(exit);
    }
    openState.takers.clear();
    for (const awaiter of openState.awaiters) {
      awaiter(exit);
    }
    openState.awaiters.clear();
  };
  if (deferNotify)
    self.dispatcher.scheduleTask(notify, 0);
  else
    notify();
};

// node_modules/effect/dist/Semaphore.js
var makeUnsafe4 = (permits) => new SemaphoreImpl(permits);
var firstAvailableWaiter = (self) => {
  if (self.free < self.waiterPermitsLowerBound)
    return;
  for (const waiter of self.waiters) {
    if (waiter.permits <= self.free)
      return waiter;
  }
};
var takePermits = (self, n, onAcquire, restore = identity2, spanName, options) => withFiber((fiber) => {
  if (self.free >= n && firstAvailableWaiter(self) === undefined) {
    self.taken += n;
    return onAcquire(fiber);
  }
  const span = spanName === undefined ? undefined : makeSpanUnsafe(fiber, spanName, options);
  const waiter = {
    permits: n,
    resume: undefined
  };
  const remove = (exit) => {
    if (self.waiters.delete(waiter)) {
      if (self.waiters.size === 0)
        self.waiterPermitsLowerBound = Infinity;
      self.releaseUnsafe(fiber, 0);
      if (span) {
        endSpanUnsafe(span, exit, fiber.getRef(ClockRef), fiber.getRef(TracerTimingEnabled));
      }
    }
    return;
  };
  self.waiters.add(waiter);
  if (n < self.waiterPermitsLowerBound)
    self.waiterPermitsLowerBound = n;
  onExitUnsafe(fiber, remove);
  const wait = restore(callbackNoSignal((resume) => {
    if (firstAvailableWaiter(self) === waiter) {
      resume(void_);
    } else {
      waiter.resume = resume;
    }
  }, self));
  const claim = withFiber(() => {
    if (firstAvailableWaiter(self) !== waiter)
      return loop;
    self.taken += n;
    const acquired = onAcquire(fiber);
    remove(exitVoid);
    return acquired;
  });
  const loop = flatMap(wait, () => claim);
  return loop;
});
var TypeId12 = "~effect/Semaphore";
var withPermitsImpl = (self, n, spanName, options) => (effect) => uninterruptibleMask((restore) => takePermits(self, n, (fiber) => {
  onExitUnsafe(fiber, () => {
    self.releaseUnsafe(fiber, n);
    return;
  });
  return restore(effect);
}, restore, spanName, options));

class SemaphoreImpl {
  [TypeId12] = TypeId12;
  waiters = /* @__PURE__ */ new Set;
  waiterPermitsLowerBound = Infinity;
  taken = 0;
  permits;
  constructor(permits) {
    this.permits = permits;
  }
  get free() {
    return this.permits - this.taken;
  }
  take(n) {
    return takePermits(this, n, () => succeed3(n));
  }
  takeScoped(n) {
    return uninterruptibleMask((restore) => flatMap(scope, (scope) => takePermits(this, n, () => scopeAddFinalizer(scope, this.release(n)), restore)));
  }
  takeIfAvailable(n) {
    return suspend(() => {
      if (this.free < n)
        return succeed3(false);
      this.taken += n;
      return succeed3(true);
    });
  }
  releaseUnsafe(fiber, n) {
    this.taken -= n;
    if (this.waiters.size > 0) {
      fiber.currentDispatcher.scheduleTask(() => {
        let remaining = this.free;
        const woken = [];
        for (const waiter of this.waiters) {
          if (remaining < this.waiterPermitsLowerBound)
            break;
          if (waiter.permits > remaining)
            continue;
          remaining -= waiter.permits;
          woken.push(waiter);
        }
        for (const waiter of woken) {
          if (!this.waiters.has(waiter))
            continue;
          const resume = waiter.resume;
          waiter.resume = undefined;
          resume?.(void_);
        }
      }, 0);
    }
    return this.free;
  }
  resize(permits) {
    return withFiber((fiber) => {
      this.permits = permits;
      if (this.free < 0)
        return void_;
      this.releaseUnsafe(fiber, 0);
      return void_;
    });
  }
  release(n) {
    return withFiber((fiber) => succeed3(this.releaseUnsafe(fiber, n)));
  }
  get releaseAll() {
    return withFiber((fiber) => succeed3(this.releaseUnsafe(fiber, this.taken)));
  }
  withPermits(n) {
    return withPermitsImpl(this, n);
  }
  withPermit = /* @__PURE__ */ this.withPermits(1);
  withPermitsIfAvailable(n) {
    return (self) => uninterruptibleMask((restore) => {
      if (this.free < n)
        return succeedNone;
      this.taken += n;
      return onExitPrimitive(restore(asSome(self)), () => {
        this.releaseUnsafe(getCurrentFiber(), n);
        return;
      }, true);
    });
  }
}

// node_modules/effect/dist/Channel.js
var TypeId13 = "~effect/Channel";
var isChannel = (u) => hasProperty2(u, TypeId13);
var ChannelProto = {
  [TypeId13]: {
    _Env: identity2,
    _InErr: identity2,
    _InElem: identity2,
    _OutErr: identity2,
    _OutElem: identity2
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var fromTransform = (transform) => {
  const self = Object.create(ChannelProto);
  self.transform = (upstream, scope) => catchCause2(transform(upstream, scope), (cause) => succeed5(failCause3(cause)));
  return self;
};
var transformPull = (self, f) => fromTransform((upstream, scope) => flatMap2(toTransform(self)(upstream, scope), (pull) => f(pull, scope)));
var fromPull = (effect) => fromTransform((_, __) => effect);
var fromTransformBracket = (f) => fromTransform(fnUntraced2(function* (upstream, scope) {
  const closableScope = forkUnsafe2(scope);
  const onCause = (cause) => close(closableScope, doneExitFromCause(cause));
  const pull = yield* onError2(f(upstream, scope, closableScope), onCause);
  return onError2(pull, onCause);
}));
var toTransform = (channel) => channel.transform;
var suspend3 = (evaluate) => fromTransform((upstream, scope) => suspend2(() => toTransform(evaluate())(upstream, scope)));
var fromIterator = (iterator) => fromPull(sync2(() => {
  const iter = iterator();
  return suspend2(() => {
    const state = iter.next();
    return state.done ? done2(state.value) : succeed5(state.value);
  });
}));
var succeed7 = (value) => fromEffect(succeed5(value));
var empty3 = /* @__PURE__ */ fromPull(/* @__PURE__ */ succeed5(/* @__PURE__ */ done2()));
var failCause5 = (cause) => fromPull(failCause3(cause));
var die4 = (defect) => failCause5(die2(defect));
var fromEffect = (effect) => fromPull(sync2(() => {
  let done = false;
  return suspend2(() => {
    if (done)
      return done2();
    done = true;
    return effect;
  });
}));
var fromAsyncIterable = (iterable, onError) => fromTransform(fnUntraced2(function* (_, scope) {
  const iter = iterable[Symbol.asyncIterator]();
  let pulling = false;
  if (iter.return) {
    yield* addFinalizer(scope, suspend2(() => pulling ? sync2(() => void iter.return().catch(constVoid)) : promise2(() => iter.return())));
  }
  return flatMap2(tryPromise2({
    try: () => {
      const promise = iter.next();
      pulling = true;
      return promise.finally(() => {
        pulling = false;
      });
    },
    catch: onError
  }), (result) => result.done ? done2(result.value) : succeed5(result.value));
}));
var fromAsyncIterableArray = (iterable, onError) => map7(fromAsyncIterable(iterable, onError), of);
var map7 = /* @__PURE__ */ dual(2, (self, f) => transformPull(self, (pull) => sync2(() => {
  let i = 0;
  return map4(pull, (o) => f(o, i++));
})));
var concurrencyIsSequential = (concurrency) => concurrency === undefined || concurrency !== "unbounded" && concurrency <= 1;
var mapEffect = /* @__PURE__ */ dual((args) => isChannel(args[0]), (self, f, options) => concurrencyIsSequential(options?.concurrency) ? mapEffectSequential(self, f) : mapEffectConcurrent(self, f, options));
var mapEffectSequential = (self, f) => fromTransform((upstream, scope) => {
  let i = 0;
  return map4(toTransform(self)(upstream, scope), flatMap2((o) => f(o, i++)));
});
var mapEffectConcurrent = (self, f, options) => fromTransformBracket(fnUntraced2(function* (upstream, scope, forkedScope) {
  let i = 0;
  const pull = yield* toTransform(self)(upstream, scope);
  const concurrencyN = options.concurrency === "unbounded" ? Number.MAX_SAFE_INTEGER : Math.min(options.concurrency, Number.MAX_SAFE_INTEGER);
  const queue = yield* bounded(0);
  yield* addFinalizer(forkedScope, shutdown(queue));
  const runFork = runForkWith2(yield* context2());
  const trackFiber = runIn(forkedScope);
  if (options.unordered) {
    const semaphore = makeUnsafe4(concurrencyN);
    const release = constant(semaphore.release(1));
    const handle = matchCauseEffect2({
      onFailure: (cause) => flatMap2(failCause4(queue, cause), release),
      onSuccess: (value) => flatMap2(offer(queue, value), release)
    });
    yield* semaphore.take(1).pipe(flatMap2(() => pull), flatMap2((value) => {
      const index = i++;
      trackFiber(runFork(handle(suspend2(() => f(value, index)))));
      return void_3;
    }), forever2({
      disableYield: true
    }), catchCause2((cause) => semaphore.withPermits(concurrencyN - 1)(failCause4(queue, cause))), forkIn2(forkedScope));
  } else {
    const effects = yield* bounded(concurrencyN - 2);
    yield* addFinalizer(forkedScope, shutdown(effects));
    yield* take2(effects).pipe(flatten3, flatMap2((value) => offer(queue, value)), forever2({
      disableYield: true
    }), catchCause2((cause) => failCause4(queue, cause)), forkIn2(forkedScope));
    let errorCause;
    const onExit = (exit) => {
      if (exit._tag === "Success")
        return;
      errorCause = exit.cause;
      failCauseUnsafe(queue, exit.cause);
    };
    yield* pull.pipe(flatMap2((value) => {
      if (errorCause)
        return failCause3(errorCause);
      const index = i++;
      const fiber = runFork(suspend2(() => f(value, index)));
      trackFiber(fiber);
      fiber.addObserver(onExit);
      return offer(effects, join6(fiber));
    }), forever2({
      disableYield: true
    }), catchCause2((cause) => offer(effects, failCause2(cause)).pipe(andThen2(failCause4(effects, cause)))), forkIn2(forkedScope));
  }
  return take2(queue);
}));
var flatMap3 = /* @__PURE__ */ dual((args) => isChannel(args[0]), (self, f, options) => concurrencyIsSequential(options?.concurrency) ? flatMapSequential(self, f) : flatMapConcurrent(self, f, options));
var flatMapSequential = (self, f) => fromTransform((upstream, scope) => map4(toTransform(self)(upstream, scope), (pull) => {
  let childPull;
  let childScope;
  const makePull = flatMap2(pull, (value) => {
    childScope ??= forkUnsafe2(scope);
    return flatMapEager2(toTransform(f(value))(upstream, childScope), (pull) => {
      childPull = catchHalt(pull);
      return childPull;
    });
  });
  const catchHalt = catchDone((_) => {
    childPull = undefined;
    if (childScope.state._tag === "Empty") {
      return makePull;
    }
    const close2 = close(childScope, void_2);
    childScope = undefined;
    return flatMap2(close2, () => makePull);
  });
  return suspend2(() => childPull ?? makePull);
}));
var flatMapConcurrent = (self, f, options) => self.pipe(map7(f), mergeAll(options));
var flatten4 = (channels) => flatMap3(channels, identity2);
var flattenArray = (self) => transformPull(self, (pull) => {
  let array;
  let index = 0;
  const pump = suspend2(function loop() {
    if (array === undefined) {
      return flatMap2(pull, (array_) => {
        switch (array_.length) {
          case 0:
            return loop();
          case 1:
            return succeed5(array_[0]);
          default: {
            array = array_;
            return succeed5(array_[index++]);
          }
        }
      });
    }
    const next = array[index++];
    if (index >= array.length) {
      array = undefined;
      index = 0;
    }
    return succeed5(next);
  });
  return succeed5(pump);
});
var filterArray = /* @__PURE__ */ dual(2, (self, predicate) => transformPull(self, (pull) => succeed5(flatMap2(pull, function loop(arr) {
  const passes = [];
  for (let i = 0;i < arr.length; i++) {
    if (predicate(arr[i])) {
      passes.push(arr[i]);
    }
  }
  return isReadonlyArrayNonEmpty(passes) ? succeed5(passes) : flatMap2(pull, loop);
}))));
var catchCause3 = /* @__PURE__ */ dual(2, (self, f) => fromTransform((upstream, scope) => {
  let forkedScope = forkUnsafe2(scope);
  return map4(toTransform(self)(upstream, forkedScope), (pull) => {
    let currentPull = pull.pipe(catchCause2((cause) => {
      if (isDoneCause(cause)) {
        return failCause3(cause);
      }
      const toClose = forkedScope;
      forkedScope = forkUnsafe2(scope);
      return close(toClose, failCause2(cause)).pipe(andThen2(toTransform(f(cause))(upstream, forkedScope)), flatMap2((childPull) => {
        currentPull = childPull;
        return childPull;
      }));
    }));
    return suspend2(() => currentPull);
  });
}));
var mergeAll = /* @__PURE__ */ dual(2, (channels, {
  bufferSize = 16,
  concurrency,
  switch: switch_ = false
}) => fromTransformBracket(fnUntraced2(function* (upstream, scope, forkedScope) {
  const concurrencyN = concurrency === "unbounded" ? Number.MAX_SAFE_INTEGER : Math.max(1, concurrency);
  const semaphore = switch_ ? undefined : makeUnsafe4(concurrencyN);
  const doneLatch = yield* make9(true);
  const fibers = new Map;
  const queue = yield* bounded(bufferSize);
  yield* addFinalizer(forkedScope, shutdown(queue));
  const pull = yield* toTransform(channels)(upstream, scope);
  yield* gen2(function* () {
    while (true) {
      let pullFiber;
      if (semaphore) {
        if (fibers.size < concurrencyN) {
          yield* semaphore.take(1);
        } else {
          pullFiber = yield* forkChild2(pull);
          yield* raceFirst2(semaphore.take(1), andThen2(join6(pullFiber), never2));
        }
      }
      const channel = pullFiber === undefined ? yield* pull : yield* join6(pullFiber);
      const childScope = forkUnsafe2(forkedScope);
      const childPull = yield* toTransform(channel)(upstream, childScope);
      while (fibers.size >= concurrencyN) {
        const [fiber, fiberScope] = headUnsafe(fibers);
        fibers.delete(fiber);
        if (fibers.size === 0)
          yield* doneLatch.open;
        yield* interrupt3(fiber);
        yield* ignoreCause2(close(fiberScope, interrupt()));
      }
      const fiber = yield* childPull.pipe(tap2(() => yieldNow2), flatMap2((value) => offer(queue, value)), forever2({
        disableYield: true
      }), onError2(fnUntraced2(function* (cause) {
        const exit = doneExitFromCause(cause);
        const closeExit = yield* exit2(close(childScope, exit));
        if (!fibers.has(fiber))
          return;
        const failure = asVoidAll([exit, closeExit]);
        if (isFailure3(failure))
          yield* failCause4(queue, failure.cause);
        fibers.delete(fiber);
        if (semaphore)
          yield* semaphore.release(1);
        if (fibers.size === 0)
          yield* doneLatch.open;
      })), forkChild2);
      doneLatch.closeUnsafe();
      fibers.set(fiber, childScope);
    }
  }).pipe(catchCause2((cause) => {
    const halt = filterDone(cause);
    if (isSuccess2(halt)) {
      return doneLatch.whenOpen(failCause4(queue, cause));
    }
    return failCause4(queue, cause);
  }), forkIn2(forkedScope));
  return take2(queue);
})));
var merge2 = /* @__PURE__ */ dual((args) => isChannel(args[0]) && isChannel(args[1]), (left, right, options) => fromTransformBracket(fnUntraced2(function* (upstream, _scope, forkedScope) {
  const strategy = options?.haltStrategy ?? "both";
  const queue = yield* bounded(0);
  yield* addFinalizer(forkedScope, shutdown(queue));
  let done = 0;
  function onExit(side, cause) {
    done++;
    if (!isDoneCause(cause)) {
      return failCause4(queue, cause);
    }
    switch (strategy) {
      case "both": {
        return done === 2 ? failCause4(queue, cause) : void_3;
      }
      case "left":
      case "right": {
        return side === strategy ? failCause4(queue, cause) : void_3;
      }
      case "either": {
        return failCause4(queue, cause);
      }
    }
  }
  const runSide = (side, channel, scope) => toTransform(channel)(upstream, scope).pipe(flatMap2((pull) => pull.pipe(flatMap2((value) => offer(queue, value)), forever2)), onError2((cause) => onExitPrimitive2(doneExitFromCause(cause), (exit) => close(scope, exit)).pipe(matchCauseEffect2({
    onFailure: (cause) => onExit(side, cause),
    onSuccess: () => onExit(side, cause)
  }))), forkIn2(forkedScope, {
    startImmediately: true
  }));
  yield* runSide("left", left, forkUnsafe2(forkedScope));
  yield* runSide("right", right, forkUnsafe2(forkedScope));
  return take2(queue);
})));
var interruptWhen = /* @__PURE__ */ dual(2, (self, effect) => merge2(self, fromPull(succeed5(flatMap2(effect, done2))), {
  haltStrategy: "either"
}));
var onExit3 = /* @__PURE__ */ dual(2, (self, finalizer) => fromTransformBracket((upstream, scope, forkedScope) => addFinalizerExit(forkedScope, finalizer).pipe(andThen2(toTransform(self)(upstream, scope)))));
var ensuring3 = /* @__PURE__ */ dual(2, (self, finalizer) => onExit3(self, (_) => finalizer));
var runWith = (self, f, onHalt) => suspend2(() => {
  const scope = makeUnsafe2();
  const makePull = toTransform(self)(done2(), scope);
  return catchDone(flatMap2(makePull, f), onHalt ? onHalt : succeed5).pipe(onExit2((exit) => close(scope, exit)));
});
var runForEach = /* @__PURE__ */ dual(2, (self, f) => runWith(self, (pull) => forever2(flatMap2(pull, f), {
  disableYield: true
})));
var toPullScoped = (self, scope) => toTransform(self)(done2(), scope);

// node_modules/effect/dist/internal/stream.js
var TypeId14 = "~effect/Stream";
var streamVariance = {
  _R: identity2,
  _E: identity2,
  _A: identity2
};
var Stream = function(channel) {
  this.channel = channel;
};
Stream.prototype = {
  [TypeId14]: streamVariance,
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var fromChannel = (channel) => new Stream(channel);

// node_modules/effect/dist/Stream.js
var TypeId15 = "~effect/Stream";
var isStream = (u) => hasProperty2(u, TypeId15);
var fromChannel2 = fromChannel;
var fromEffectDrain = (effect) => fromPull2(succeed5(flatMap2(effect, () => done2())));
var tick = (interval) => fromPull2(sync2(() => {
  let first = true;
  const effect = succeed5(of(undefined));
  const delayed = delay2(effect, interval);
  return suspend2(() => {
    if (first) {
      first = false;
      return effect;
    }
    return delayed;
  });
}));
var fromPull2 = (pull) => fromChannel2(fromPull(pull));
var transformPull2 = (self, f) => fromChannel2(fromTransform((_, scope) => flatMap2(toPullScoped(self.channel, scope), (pull) => f(pull, scope))));
var toChannel = (stream) => stream.channel;
var empty4 = /* @__PURE__ */ fromChannel2(empty3);
var make12 = (...values) => fromArray2(values);
var suspend4 = (stream) => {
  const suspended = fromChannel2(suspend3(() => stream().channel));
  suspendedStreams.set(suspended, stream);
  return suspended;
};
var suspendedStreams = /* @__PURE__ */ new WeakMap;
var failCause6 = (cause) => fromChannel2(failCause5(cause));
var die5 = (defect) => fromChannel2(die4(defect));
var fromArray2 = (array) => isReadonlyArrayNonEmpty(array) ? fromChannel2(succeed7(array)) : empty4;
var fromAsyncIterable2 = (iterable, onError) => fromChannel2(fromAsyncIterableArray(iterable, onError));
var map8 = /* @__PURE__ */ dual(2, (self, f) => suspend4(() => {
  let i = 0;
  return fromChannel2(map7(self.channel, map((o) => f(o, i++))));
}));
var mapEffect2 = /* @__PURE__ */ dual((args) => isStream(args[0]), (self, f, options) => self.channel.pipe(flattenArray, mapEffect(f, options), map7(of), fromChannel2));
var tap3 = /* @__PURE__ */ dual((args) => isStream(args[0]), (self, f, options) => mapEffect2(self, (a) => as2(f(a), a), options));
var concat = /* @__PURE__ */ dual(2, (self, that) => {
  const stream = fromChannel2(flatten4(fromIterator(() => concatChannels(self, that))));
  concatParts.set(stream, [self, that]);
  return stream;
});
var concatParts = /* @__PURE__ */ new WeakMap;
function* concatChannels(self, that) {
  const stack = [that, self];
  while (stack.length > 0) {
    const stream = stack.pop();
    const parts = concatParts.get(stream);
    if (parts !== undefined) {
      stack.push(parts[1], parts[0]);
      continue;
    }
    const evaluate = suspendedStreams.get(stream);
    if (evaluate === undefined) {
      yield stream.channel;
      continue;
    }
    try {
      stack.push(evaluate());
    } catch (defect) {
      stack.push(die5(defect));
    }
    yield empty3;
  }
}
var merge3 = /* @__PURE__ */ dual((args) => isStream(args[0]) && isStream(args[1]), (self, that, options) => fromChannel2(merge2(toChannel(self), toChannel(that), options)));
var filter5 = /* @__PURE__ */ dual(2, (self, predicate) => fromChannel2(filterArray(toChannel(self), predicate)));
var catchCause4 = /* @__PURE__ */ dual(2, (self, f) => self.channel.pipe(catchCause3((cause) => f(cause).channel), fromChannel2));
var drop = /* @__PURE__ */ dual(2, (self, n) => {
  const count = normalize(n);
  if (count === 0)
    return self;
  return transformPull2(self, (pull, _scope) => sync2(() => {
    let dropped = 0;
    const pump = pull.pipe(flatMap2((chunk) => {
      if (dropped >= count)
        return succeed5(chunk);
      dropped += chunk.length;
      if (dropped <= count)
        return pump;
      return succeed5(chunk.slice(count - dropped));
    }));
    return pump;
  }));
});
var rechunk = /* @__PURE__ */ dual(2, (self, target) => {
  target = normalizeNonEmpty(target);
  return transformPull2(self, (pull, _scope) => sync2(() => {
    let chunk = empty();
    let index = 0;
    let current;
    let cause;
    return suspend2(function loop() {
      if (cause)
        return failCause3(cause);
      else if (current === undefined) {
        return flatMap2(pull, (arr) => {
          if (chunk.length === 0 && arr.length === target) {
            return succeed5(arr);
          } else if (chunk.length + arr.length < target) {
            for (let i = 0;i < arr.length; i++) {
              chunk.push(arr[i]);
            }
            return loop();
          }
          current = arr;
          return loop();
        });
      }
      for (;index < current.length; ) {
        chunk.push(current[index++]);
        if (chunk.length === target) {
          const result = chunk;
          chunk = [];
          return succeed5(result);
        }
      }
      index = 0;
      current = undefined;
      return loop();
    }).pipe(catchCause2((cause_) => {
      if (chunk.length === 0)
        return failCause3(cause_);
      const result = chunk;
      cause = cause_;
      chunk = [];
      return succeed5(result);
    }));
  }));
});
var encodeText = (self) => suspend4(() => {
  const encoder = new TextEncoder;
  return map8(self, (chunk) => encoder.encode(chunk));
});
var interruptWhen2 = /* @__PURE__ */ dual(2, (self, effect) => fromChannel2(interruptWhen(self.channel, effect)));
var ensuring4 = /* @__PURE__ */ dual(2, (self, finalizer) => fromChannel2(ensuring3(self.channel, finalizer)));
var toReadableStreamWith = /* @__PURE__ */ dual((args) => isStream(args[0]), (self, context, options) => {
  let currentResolve = undefined;
  let fiber = undefined;
  let cancelled = false;
  const latch = makeUnsafe3(false);
  const signal = options?.signal;
  const onAbort = () => fiber.interruptUnsafe();
  return new ReadableStream({
    start(controller) {
      fiber = runFork2(provideContext2(runForEach(transformPull(self.channel, (pull) => succeed5(latch.whenOpen(pull))), (chunk) => sync2(() => {
        latch.closeUnsafe();
        for (let i = 0;i < chunk.length; i++) {
          controller.enqueue(chunk[i]);
        }
        currentResolve();
        currentResolve = undefined;
      })), context));
      fiber.addObserver((exit) => {
        signal?.removeEventListener("abort", onAbort);
        if (cancelled)
          return;
        if (exit._tag === "Failure" && signal?.aborted !== true) {
          controller.error(squash(exit.cause));
        } else {
          controller.close();
        }
      });
      if (signal !== undefined && fiber.pollUnsafe() === undefined) {
        if (signal.aborted)
          onAbort();
        else
          signal.addEventListener("abort", onAbort, {
            once: true
          });
      }
    },
    pull() {
      return new Promise((resolve) => {
        currentResolve = resolve;
        latch.openUnsafe();
      });
    },
    cancel() {
      if (!fiber)
        return;
      cancelled = true;
      return runPromise2(asVoid2(interrupt3(fiber)));
    }
  }, options?.strategy);
});
var toReadableStreamEffect = /* @__PURE__ */ dual((args) => isStream(args[0]), (self, options) => map4(context2(), (context) => toReadableStreamWith(self, context, options)));

// node_modules/@sibylline-labs/hera/dist/core/http/sse-frames.js
var LINE_BREAK = /[\r\n]/;
function assertSseLine(text, what) {
  if (LINE_BREAK.test(text)) {
    throw new TypeError(`HeraHttp.sse: ${what} must not contain a line break`);
  }
}
function sseDataFrame(value) {
  const json = JSON.stringify(value);
  if (json === undefined) {
    throw new TypeError("HeraHttp.sse: value has no JSON representation");
  }
  return `data: ${json}

`;
}
function sseSentinelFrame(text) {
  assertSseLine(text, "sentinel");
  return `data: ${text}

`;
}
function sseCommentFrame(text) {
  assertSseLine(text, "comment");
  return `: ${text}

`;
}
function sseErrorFrame(code, message) {
  return sseDataFrame({ error: { code, message } });
}

// node_modules/@sibylline-labs/hera/dist/core/http/sse.js
var DEFAULT_ERRORS = {
  messages: { stream_failed: "Stream failed" },
  classify: () => "stream_failed"
};
var SSE_HEADERS = {
  "content-type": "text/event-stream; charset=utf-8",
  "cache-control": "no-store"
};
function toStream(source, signal) {
  const value = typeof source === "function" ? source(signal) : source;
  return isStream(value) ? value : fromAsyncIterable2(value, (error) => error);
}
function abortedWith(signal) {
  return callback2((resume) => {
    const onAbort = () => resume(fail6(signal.reason));
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    return sync2(() => signal.removeEventListener("abort", onAbort));
  });
}
function errorRow(errors, cause) {
  const table = errors.messages;
  let code;
  try {
    code = errors.classify(cause);
  } catch {
    code = undefined;
  }
  if (code === undefined || !Object.hasOwn(table, code)) {
    code = Object.keys(table)[0];
  }
  if (code === undefined) {
    return { code: "stream_failed", message: DEFAULT_ERRORS.messages.stream_failed };
  }
  return { code, message: table[code] };
}
function sse(source, options) {
  return suspend2(() => {
    const errors = options?.errors ?? DEFAULT_ERRORS;
    const sentinel = options?.sentinel === undefined ? undefined : sseSentinelFrame(options.sentinel);
    const comment = options?.keepalive === undefined ? undefined : sseCommentFrame(options.keepalive.comment ?? "keepalive");
    const upstream = new AbortController;
    let outcome;
    let wrote = false;
    let frames = suspend4(() => toStream(source, upstream.signal));
    if (options?.signal !== undefined) {
      frames = merge3(frames, fromEffectDrain(abortedWith(options.signal)), { haltStrategy: "left" });
    }
    let body = frames.pipe(rechunk(1), map8(sseDataFrame), tap3(() => sync2(() => wrote = true)), concat(suspend4(() => {
      outcome ??= { _tag: "done" };
      return sentinel === undefined ? empty4 : make12(sentinel);
    })));
    if (options?.keepalive !== undefined && comment !== undefined) {
      const keepalives = tick(options.keepalive.interval).pipe(drop(1), filter5(() => {
        const idle = !wrote;
        wrote = false;
        return idle;
      }), map8(() => comment));
      body = merge3(body, keepalives, { haltStrategy: "left" });
    }
    body = body.pipe(catchCause4((cause) => {
      if (hasInterruptsOnly2(cause)) {
        return failCause6(cause);
      }
      const { code, message } = errorRow(errors, squash(cause));
      outcome ??= { _tag: "failed", code };
      return make12(sseErrorFrame(code, message));
    }));
    const disconnect = options?.disconnect;
    if (disconnect !== undefined) {
      body = disconnect.aborted ? empty4 : body.pipe(interruptWhen2(abortedWith(disconnect).pipe(ignore2)));
    }
    const encoded = body.pipe(ensuring4(sync2(() => {
      const ended = outcome ?? { _tag: "cancelled" };
      if (ended._tag !== "done") {
        upstream.abort(new DOMException("The event stream ended.", "AbortError"));
      }
      try {
        options?.onEnd?.(ended);
      } catch {}
    })), encodeText);
    return toReadableStreamEffect(encoded).pipe(map4((readable) => new Response(readable, { status: 200, headers: SSE_HEADERS })));
  });
}

// node_modules/@sibylline-labs/hera/dist/core/http/sse-read.js
var HeraSseReadErrorReasonSchema = Literals([
  "FrameTooLarge",
  "BodyTooLarge",
  "Incomplete",
  "ReadFailed"
]);
var FAILURES = {
  FrameTooLarge: { slug: "sse-frame-too-large", message: "Event stream frame is over maxFrameBytes" },
  BodyTooLarge: { slug: "sse-body-too-large", message: "Event stream body is over maxBytes" },
  Incomplete: { slug: "sse-incomplete", message: "Event stream ended early" },
  ReadFailed: { slug: "sse-read-failed", message: "Event stream read failed" }
};

class HeraSseReadError extends TaggedError3()("HeraSseReadError", {
  reason: HeraSseReadErrorReasonSchema,
  slug: ErrorSlug,
  errorName: optional2(String5)
}) {
  get message() {
    return FAILURES[this.reason].message;
  }
}
function failure(reason, errorName) {
  return new HeraSseReadError({
    reason,
    slug: ErrorSlug.make(FAILURES[reason].slug),
    ...errorName === undefined ? {} : { errorName }
  });
}
var LF = 10;
var CR = 13;
var BOM = "\uFEFF";
function dataValue(line) {
  if (line === "data")
    return "";
  if (!line.startsWith("data:"))
    return;
  return line.slice(line.startsWith("data: ") ? 6 : 5);
}

class SseEventParser {
  maxFrameBytes;
  decoder = new TextDecoder("utf-8", { fatal: false, ignoreBOM: true });
  line = new Uint8Array(256);
  lineBytes = 0;
  data = [];
  dataBytes = 0;
  firstLine = true;
  afterCr = false;
  constructor(maxFrameBytes) {
    this.maxFrameBytes = maxFrameBytes;
  }
  get midEvent() {
    return this.lineBytes > 0 || this.data.length > 0;
  }
  *push(chunk) {
    let start = 0;
    for (let at = 0;at < chunk.byteLength; at++) {
      const byte = chunk[at];
      if (byte !== LF && byte !== CR)
        continue;
      const endsCrLf = byte === LF && this.afterCr && at === start;
      if (!endsCrLf) {
        this.append(chunk.subarray(start, at));
        const payload = this.endLine();
        if (payload !== undefined)
          yield payload;
      }
      this.afterCr = byte === CR;
      start = at + 1;
    }
    this.append(chunk.subarray(start));
  }
  append(bytes) {
    if (bytes.byteLength === 0)
      return;
    this.afterCr = false;
    const size = this.lineBytes + bytes.byteLength;
    if (this.dataBytes + size > this.maxFrameBytes)
      throw failure("FrameTooLarge");
    if (size > this.line.byteLength) {
      const grown = new Uint8Array(Math.max(size, this.line.byteLength * 2));
      grown.set(this.line.subarray(0, this.lineBytes));
      this.line = grown;
    }
    this.line.set(bytes, this.lineBytes);
    this.lineBytes = size;
  }
  endLine() {
    const size = this.lineBytes;
    let line = this.decoder.decode(this.line.subarray(0, size));
    this.lineBytes = 0;
    if (this.firstLine && line.startsWith(BOM))
      line = line.slice(1);
    this.firstLine = false;
    if (line === "") {
      const payload = this.data.length === 0 ? undefined : this.data.join(`
`);
      this.data = [];
      this.dataBytes = 0;
      return payload;
    }
    const value = dataValue(line);
    if (value !== undefined) {
      this.data.push(value);
      this.dataBytes += size;
    }
    return;
  }
}
async function* readEvents(body, options) {
  const { maxFrameBytes, maxBytes, sentinel, signal } = options;
  if (body === null) {
    signal?.throwIfAborted();
    if (sentinel !== undefined)
      throw failure("Incomplete");
    return;
  }
  const parser = new SseEventParser(maxFrameBytes);
  const reader = body.getReader();
  let total = 0;
  let ended = false;
  const cancel = () => void reader.cancel(signal?.reason).catch(() => {});
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
    for (;; ) {
      let next;
      try {
        next = await reader.read();
      } catch (cause) {
        signal?.throwIfAborted();
        throw failure("ReadFailed", cause instanceof Error ? cause.name : undefined);
      }
      signal?.throwIfAborted();
      if (next.done) {
        ended = true;
        if (sentinel !== undefined || parser.midEvent)
          throw failure("Incomplete");
        return;
      }
      const room = maxBytes - total;
      total += next.value.byteLength;
      for (const payload of parser.push(next.value.subarray(0, room))) {
        if (payload === sentinel)
          return;
        yield payload;
        signal?.throwIfAborted();
      }
      if (total > maxBytes)
        throw failure("BodyTooLarge");
    }
  } finally {
    signal?.removeEventListener("abort", cancel);
    if (!ended)
      cancel();
    reader.releaseLock();
  }
}
function assertCap2(value, name) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`HeraHttp.sseRead: ${name} must be a positive safe integer`);
  }
}
function sseRead(response, options) {
  assertCap2(options.maxFrameBytes, "maxFrameBytes");
  assertCap2(options.maxBytes, "maxBytes");
  return readEvents(response.body, options);
}

// node_modules/@sibylline-labs/hera/dist/core/http/client.js
function request(options) {
  return exchange(options, ({ url, method, res, body }) => {
    const text = new TextDecoder().decode(body.bytes);
    const base = {
      status: res.status,
      headers: res.headers,
      text,
      truncated: body.truncated,
      byteLength: body.byteLength
    };
    if (options.schema === undefined) {
      if (isRedirectResponse(res) && (options.redirect !== "manual" || options.allowRedirect !== true)) {
        return fail6(makeRedirectRefusedHttpError(url, method, res.status));
      }
      return succeed5({ ...base, data: text });
    }
    let parsedJson;
    try {
      parsedJson = JSON.parse(text);
    } catch (cause) {
      return fail6(makeDecodeHttpError(url, method, res.status, cause));
    }
    const decoded = decodeResult(options.schema, parsedJson);
    if (decoded._tag === "Failure") {
      return fail6(makeDecodeHttpError(url, method, res.status, decoded.failure, decoded.failure.issues));
    }
    return succeed5({ ...base, data: decoded.success });
  });
}
function requestBytes(options) {
  return exchange(options, ({ url, method, res, body }) => {
    if (isRedirectResponse(res) && (options.redirect !== "manual" || options.allowRedirect !== true)) {
      return fail6(makeRedirectRefusedHttpError(url, method, res.status));
    }
    return succeed5({
      status: res.status,
      headers: res.headers,
      bytes: body.bytes,
      truncated: body.truncated,
      byteLength: body.byteLength
    });
  });
}
function get2(url, options) {
  return request({ ...options, url, method: "GET" });
}
function post(url, options) {
  return request({ ...options, url, method: "POST" });
}
function put(url, options) {
  return request({ ...options, url, method: "PUT" });
}
function patch(url, options) {
  return request({ ...options, url, method: "PATCH" });
}
function del(url, options) {
  return request({ ...options, url, method: "DELETE" });
}
var HeraHttp = {
  toProblemResponse,
  readRefusal,
  readReply,
  raw,
  sse,
  sseRead,
  parseRetryAfter,
  readTextBounded,
  readBytesBounded,
  gunzipBounded,
  gunzipBase64Bounded,
  readBody,
  request,
  requestBytes,
  get: get2,
  post,
  put,
  patch,
  delete: del,
  graphql,
  createOnce,
  connectionPages,
  RateLimitedError,
  HeraHttpError,
  HeraBodyReadError,
  HeraSseReadError,
  DEFAULT_MAX_RESPONSE_BYTES,
  DEFAULT_HTTP_TIMEOUT_MS
};

// src/runner/http-probe-check.ts
var MAX_RESPONSE_BYTES = 1024 * 1024;
var MAX_REDIRECTS = 5;
var DEFAULT_HTTP_TIMEOUT_MS2 = 1e4;
var SENSITIVE_HEADER_RE = /^(?:authorization|proxy-authorization|cookie|x-api-key|x-auth-token)$/i;
function isLoopbackHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}
function validateProbeUrl(rawUrl, allowInsecureHttp) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return "Malformed URL";
  }
  if (parsed.protocol === "https:")
    return parsed;
  if (parsed.protocol === "http:" && (allowInsecureHttp || isLoopbackHost(parsed.hostname))) {
    return parsed;
  }
  return `Refusing insecure protocol "${parsed.protocol}" (use https:// or loopback)`;
}
function probeOnce(url, method, headers, timeoutMs) {
  const exchange = HeraHttp.requestBytes({
    url,
    method,
    headers,
    timeoutMs,
    maxBytes: MAX_RESPONSE_BYTES,
    onMaxBytes: "truncate",
    redirect: "manual",
    allowRedirect: true
  }).pipe(map4((res) => ({
    status: res.status,
    location: res.headers.get("location"),
    body: new TextDecoder().decode(res.bytes),
    truncated: res.truncated
  })), catch_2((error) => {
    if (error.status === undefined || error.body === undefined) {
      const timedOut = error._tag === "HeraHttpError" && error.reason === "Timeout";
      const cause = error._tag === "HeraHttpError" ? error.cause : undefined;
      const name = timedOut ? "TimeoutError" : cause instanceof Error ? cause.name : "NetworkError";
      return fail6(Object.assign(new Error(name), { name }));
    }
    const truncated = new TextEncoder().encode(error.body).byteLength >= MAX_RESPONSE_BYTES;
    return succeed5({ status: error.status, location: null, body: error.body, truncated });
  }));
  return runPromise2(exchange);
}
async function runHttpProbeCheck(check, extra) {
  const allowInsecure = check.allow_insecure_http === true;
  const initialUrl = validateProbeUrl(check.url, allowInsecure);
  if (typeof initialUrl === "string") {
    return {
      verdict: "fail",
      evidence: {
        kind: "http-probe",
        summary: initialUrl,
        diagnostics: [{ code: "http_url_invalid", severity: "error", message: initialUrl }]
      }
    };
  }
  const timeoutMs = check.timeout_ms ?? DEFAULT_HTTP_TIMEOUT_MS2;
  const method = check.method ?? "GET";
  const initialOrigin = initialUrl.origin;
  let currentUrl = initialUrl;
  let headers = { ...check.headers ?? {} };
  let response;
  let redirects = 0;
  try {
    while (true) {
      response = await probeOnce(currentUrl.toString(), method, headers, timeoutMs);
      if (response.status >= 300 && response.status < 400) {
        const loc = response.location;
        if (loc === null || redirects >= MAX_REDIRECTS)
          break;
        const nextUrl = validateProbeUrl(new URL(loc, currentUrl).toString(), allowInsecure);
        if (typeof nextUrl === "string") {
          return {
            verdict: "fail",
            evidence: {
              kind: "http-probe",
              summary: `Unsafe redirect target: ${nextUrl}`,
              diagnostics: [{ code: "http_url_invalid", severity: "error", message: nextUrl }]
            }
          };
        }
        if (nextUrl.origin !== initialOrigin) {
          const stripped = {};
          for (const [k, v] of Object.entries(headers)) {
            if (!SENSITIVE_HEADER_RE.test(k))
              stripped[k] = v;
          }
          headers = stripped;
        }
        currentUrl = nextUrl;
        redirects += 1;
        continue;
      }
      break;
    }
  } catch (err) {
    const name = err instanceof Error ? err.name : "NetworkError";
    return {
      verdict: "fail",
      evidence: {
        kind: "http-probe",
        summary: `HTTP probe failed (${name})`,
        diagnostics: [{ code: "http_probe_failed", severity: "error", message: `Request error: ${name}` }]
      }
    };
  }
  const { body, truncated } = response;
  const expectedStatuses = check.expect_status ?? [200];
  const diagnostics = [];
  if (!expectedStatuses.includes(response.status)) {
    diagnostics.push({
      code: "http_probe_failed",
      severity: "error",
      message: `Unexpected HTTP status ${response.status} (expected ${expectedStatuses.join(", ")})`
    });
  }
  if (response.status >= 300 && response.status < 400 && (check.forbid_body_contains?.length ?? 0) > 0) {
    diagnostics.push({
      code: "http_probe_failed",
      severity: "error",
      message: `Cannot check forbidden markers on an unfollowed HTTP ${response.status} redirect`
    });
  }
  const lowerBody = body.toLowerCase();
  for (const needle of check.expect_body_contains ?? []) {
    if (!body.includes(needle)) {
      diagnostics.push({
        code: "http_probe_failed",
        severity: "error",
        message: `Response body missing expected text "${needle}"`
      });
    }
  }
  for (const forbidden of check.forbid_body_contains ?? []) {
    if (lowerBody.includes(forbidden.toLowerCase())) {
      diagnostics.push({
        code: "http_probe_failed",
        severity: "error",
        message: `Response body contains forbidden marker "${forbidden}"`
      });
    }
  }
  if (extra?.expectJsonFields !== undefined) {
    try {
      const parsed = JSON.parse(body);
      for (const [k, expectedVal] of Object.entries(extra.expectJsonFields)) {
        if (parsed[k] !== expectedVal) {
          diagnostics.push({
            code: "http_probe_failed",
            severity: "error",
            message: `JSON field "${k}" did not match expected value`
          });
        }
      }
    } catch {
      diagnostics.push({
        code: "http_probe_failed",
        severity: "error",
        message: "Expected JSON response body for expect_json_fields"
      });
    }
  }
  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "http-probe",
      summary: passed ? `HTTP ${response.status} verified for ${currentUrl.origin}${currentUrl.pathname}` : `HTTP probe failed (${diagnostics.length} issue(s))`,
      details: {
        status: response.status,
        final_url: currentUrl.toString(),
        redirects,
        body_truncated: truncated
      },
      ...diagnostics.length > 0 ? { diagnostics } : {}
    }
  };
}

// src/packs/launch-readiness/onboarding.ts
var DEFAULT_LOCKOUT_MARKERS = [
  "feature flag required",
  "not enabled for your organization",
  "waitlist only",
  "invite required",
  "linear workspace required"
];
function stringList(raw) {
  if (!Array.isArray(raw))
    return;
  const items = raw.filter((x) => typeof x === "string" && x.length > 0);
  return items.length > 0 ? items : undefined;
}
async function runZeroFlagOnboardingCheck(config, ctx) {
  const url = typeof config.url === "string" && config.url.length > 0 ? config.url : ctx.onboardingUrl ?? ctx.env.GATES_ONBOARDING_URL;
  const required = config.required === true;
  if (url === undefined || url.length === 0) {
    if (required) {
      return {
        verdict: "fail",
        evidence: {
          kind: "http-probe",
          summary: "Onboarding probe is required but no onboarding URL was configured",
          diagnostics: [
            {
              code: "onboarding_url_missing",
              severity: "error",
              message: "Configure onboarding url in gates.yaml or pass --onboarding-url"
            }
          ]
        }
      };
    }
    return {
      verdict: "pass",
      evidence: {
        kind: "http-probe",
        summary: "Optional zero-flag onboarding probe skipped (no onboarding URL configured)",
        details: { configured: false, skipped: true }
      }
    };
  }
  const expectStatus = Array.isArray(config.expect_status) ? config.expect_status.filter((n) => typeof n === "number" && Number.isInteger(n)) : [200];
  const forbidBody = stringList(config.forbid_body_contains) ?? DEFAULT_LOCKOUT_MARKERS;
  const expectBody = stringList(config.expect_body_contains);
  const timeoutMs = typeof config.timeout_ms === "number" ? config.timeout_ms : 1e4;
  const headers = {};
  if (typeof config.headers === "object" && config.headers !== null && !Array.isArray(config.headers)) {
    for (const [k, v] of Object.entries(config.headers)) {
      if (typeof v === "string")
        headers[k] = v;
    }
  }
  const expectJsonFields = typeof config.expect_json_fields === "object" && config.expect_json_fields !== null && !Array.isArray(config.expect_json_fields) ? config.expect_json_fields : undefined;
  const probe = {
    id: "launch-readiness/zero-flag-onboarding",
    kind: "http-probe",
    url,
    method: "GET",
    expect_status: expectStatus.length > 0 ? expectStatus : [200],
    forbid_body_contains: forbidBody,
    timeout_ms: timeoutMs,
    ...expectBody !== undefined ? { expect_body_contains: expectBody } : {},
    ...Object.keys(headers).length > 0 ? { headers } : {},
    ...config.allow_insecure_http === true ? { allow_insecure_http: true } : {}
  };
  return runHttpProbeCheck(probe, expectJsonFields !== undefined ? { expectJsonFields } : undefined);
}

// src/packs/launch-readiness/index.ts
var LAUNCH_READINESS_PACK_ID = "launch-readiness@1";
var LAUNCH_READINESS_PACK = {
  schema: CHECK_PACK_SCHEMA,
  pack: LAUNCH_READINESS_PACK_ID,
  description: "Empirical public launch checks: CLI doc parity, clean-room tarball install, zero internal leaks, and optional unflagged onboarding smoke.",
  checks: [
    {
      id: "launch-readiness/public-cli-parity",
      kind: "builtin",
      handler: "launch-readiness/public-cli-parity",
      description: "Verify fenced CLI invocations in README.md and docs/** match the built binary's --help tree."
    },
    {
      id: "launch-readiness/clean-room-install",
      kind: "builtin",
      handler: "launch-readiness/clean-room-install",
      description: "Pack npm tarball, install into an isolated empty directory with stripped env, and run smoke commands."
    },
    {
      id: "launch-readiness/zero-internal-leak",
      kind: "builtin",
      handler: "launch-readiness/zero-internal-leak",
      description: "Fail closed on tracker prefixes, internal domains, private paths, and secret literals across files and commit messages."
    },
    {
      id: "launch-readiness/zero-flag-onboarding",
      kind: "builtin",
      handler: "launch-readiness/zero-flag-onboarding",
      description: "Optional unflagged external-org HTTP smoke probe verifying HTTP 200 onboarding with zero manual feature flags."
    }
  ]
};
async function runLaunchReadinessHandler(handler, config, ctx) {
  switch (handler) {
    case "launch-readiness/public-cli-parity":
      return runPublicCliParityCheck(config, ctx);
    case "launch-readiness/clean-room-install":
      return runCleanRoomInstallCheck(config, ctx);
    case "launch-readiness/zero-internal-leak":
      return runZeroInternalLeakCheck(config, ctx);
    case "launch-readiness/zero-flag-onboarding":
      return runZeroFlagOnboardingCheck(config, ctx);
    default:
      throw new GatesError("unknown_check", `Unknown built-in handler "${handler}"`);
  }
}

// src/packs/security-surface/workflows.ts
import { existsSync as existsSync7, readdirSync as readdirSync5, readFileSync as readFileSync5, statSync as statSync5 } from "node:fs";
import { join as join7 } from "node:path";
var MAX_WORKFLOW_BYTES = 1048576;
var WORKFLOW_FILE_RE = /\.ya?ml$/;
var EXPRESSION_RE = /\$\{\{((?:'[^']*'|[^'}]+|\}(?!\}))*)/g;
var REFERENCE_RE = /'[^']*'|"[^"]*"|(\.\s*)?([A-Za-z_][\w-]*)(?:\s*(?:\.\s*([\w-]+)|\[\s*(?:'([^']*)'|"([^"]*)")\s*\]))?/g;
var DEPLOY_RE = /\b(?:deploy|release|publish|ship|wrangler|kubectl\s+apply|terraform\s+apply|docker\s+push|npm\s+publish|gh\s+release)\b/i;
var ANCESTRY_RE = /\bmerge-base\s+--is-ancestor\b/;
function isRecord16(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function triggerNames(on) {
  if (typeof on === "string")
    return [on];
  if (Array.isArray(on))
    return on.filter((x) => typeof x === "string");
  if (isRecord16(on))
    return Object.keys(on);
  return [];
}
function stringList2(v) {
  if (typeof v === "string")
    return [v];
  if (Array.isArray(v))
    return v.filter((x) => typeof x === "string");
  return [];
}
function pushFilter(on) {
  return isRecord16(on) && isRecord16(on.push) ? on.push : {};
}
function pushesTags(on) {
  const names = triggerNames(on);
  if (!names.includes("push"))
    return false;
  const f = pushFilter(on);
  return "tags" in f || "tags-ignore" in f || !(("branches" in f) || ("branches-ignore" in f));
}
function pushesArbitraryBranches(on) {
  if (!triggerNames(on).includes("push"))
    return false;
  const f = pushFilter(on);
  if ("branches" in f) {
    const branches = stringList2(f.branches);
    return branches.length === 0 || !branches.every((b) => b === "main" || b === "master");
  }
  if ("branches-ignore" in f)
    return true;
  return !(("tags" in f) || ("tags-ignore" in f));
}
function readsSecrets(text) {
  for (const [, expression] of text.matchAll(EXPRESSION_RE)) {
    for (const [, property, name, dotted, single, double] of expression.matchAll(REFERENCE_RE)) {
      if (property !== undefined || name?.toLowerCase() !== "secrets")
        continue;
      if ((dotted ?? single ?? double)?.toUpperCase() !== "GITHUB_TOKEN")
        return true;
    }
  }
  return false;
}
function anyReadsSecrets(value) {
  let found = false;
  JSON.stringify(value, (key, leaf) => {
    found ||= readsSecrets(key) || typeof leaf === "string" && readsSecrets(leaf);
    return leaf;
  });
  return found;
}
function jobFacts(id, job) {
  const body = isRecord16(job) ? job : {};
  const env = body.environment;
  const hasEnvironment = typeof env === "string" && env.length > 0 || isRecord16(env) && typeof env.name === "string" && env.name.length > 0;
  const inheritsSecrets = body.secrets === "inherit";
  const text = JSON.stringify({ id, name: body.name, steps: body.steps, uses: body.uses, with: body.with }) ?? "";
  return {
    id,
    hasEnvironment,
    deploys: DEPLOY_RE.test(text),
    readsSecrets: inheritsSecrets || anyReadsSecrets(job)
  };
}
function scanWorkflowSource(file, source) {
  const doc = $parseDocument(source);
  if (doc.errors.length > 0)
    return { ok: false, file, reason: `YAML parse error: ${doc.errors[0].code}` };
  const root = doc.toJS();
  if (!isRecord16(root))
    return { ok: false, file, reason: "workflow root is not a mapping" };
  const on = root.on ?? root["true"];
  const { jobs, ...rest } = root;
  const jobMap = isRecord16(jobs) ? jobs : {};
  const names = triggerNames(on);
  return {
    ok: true,
    facts: {
      file,
      pushTags: pushesTags(on),
      unguardedBranchTrigger: pushesArbitraryBranches(on) || names.includes("pull_request") || names.includes("pull_request_target"),
      hasAncestryCheck: ANCESTRY_RE.test(JSON.stringify(jobMap) ?? ""),
      workflowReadsSecrets: anyReadsSecrets(rest),
      jobs: Object.entries(jobMap).map(([id, job]) => jobFacts(id, job))
    }
  };
}
function scanWorkflows(cwd) {
  const dir = join7(cwd, ".github", "workflows");
  if (!existsSync7(dir))
    return { dirExists: false, scans: [] };
  const scans = [];
  for (const name of readdirSync5(dir).sort()) {
    if (!WORKFLOW_FILE_RE.test(name))
      continue;
    const rel = `.github/workflows/${name}`;
    const full = join7(dir, name);
    if (statSync5(full).size > MAX_WORKFLOW_BYTES) {
      scans.push({ ok: false, file: rel, reason: `workflow exceeds ${MAX_WORKFLOW_BYTES} bytes` });
      continue;
    }
    scans.push(scanWorkflowSource(rel, readFileSync5(full, "utf8")));
  }
  return { dirExists: true, scans };
}

// src/packs/security-surface/ci-checks.ts
function runWorkflowCheck(label, ctx, rule) {
  const { dirExists, scans } = scanWorkflows(ctx.cwd);
  if (!dirExists) {
    return {
      verdict: "pass",
      evidence: { kind: "check-output", summary: `${label}: no .github/workflows directory`, details: { workflows: 0 } }
    };
  }
  const diagnostics = [];
  for (const scan of scans) {
    if (!scan.ok) {
      diagnostics.push({
        code: "ci-workflow-unparseable",
        severity: "error",
        path: scan.file,
        message: `Cannot verify workflow (fail closed): ${scan.reason}`
      });
      continue;
    }
    diagnostics.push(...rule(scan.facts));
  }
  const passed = diagnostics.length === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed ? `${label}: ${scans.length} workflow(s) clean` : `${label}: ${diagnostics.length} finding(s) across ${scans.length} workflow(s)`,
      details: { workflows: scans.length, findings: diagnostics.length },
      ...passed ? {} : { diagnostics }
    }
  };
}
var tagDeployRule = (f) => {
  if (!f.pushTags)
    return [];
  const missingGate = f.jobs.filter((j) => j.deploys && !j.hasEnvironment).map((j) => j.id);
  const deploys = f.jobs.some((j) => j.deploys);
  if (!deploys || missingGate.length === 0 && f.hasAncestryCheck)
    return [];
  const gaps = [
    ...missingGate.length > 0 ? [`no protected 'environment:' on job(s) ${missingGate.join(", ")}`] : [],
    ...f.hasAncestryCheck ? [] : ["no main-ancestry check (e.g. 'git merge-base --is-ancestor HEAD origin/main')"]
  ];
  return [
    {
      code: "ci-unreviewed-tag-deploy",
      severity: "error",
      path: f.file,
      message: `Workflow deploys on tag push but has ${gaps.join(" and ")}: a pushed tag on an unreviewed commit reaches production`
    }
  ];
};
var secretWorkflowRule = (f) => {
  if (!f.unguardedBranchTrigger)
    return [];
  const exposed = f.jobs.filter((j) => !j.hasEnvironment && (j.readsSecrets || f.workflowReadsSecrets)).map((j) => j.id);
  if (exposed.length === 0)
    return [];
  return [
    {
      code: "ci-unprotected-secret-workflow",
      severity: "error",
      path: f.file,
      message: `Job(s) ${exposed.join(", ")} read secrets on arbitrary branch push or pull_request without a protected 'environment:' gate`
    }
  ];
};
function runCiUnreviewedTagDeployCheck(_config, ctx) {
  return runWorkflowCheck("ci-unreviewed-tag-deploy", ctx, tagDeployRule);
}
function runCiUnprotectedSecretWorkflowCheck(_config, ctx) {
  return runWorkflowCheck("ci-unprotected-secret-workflow", ctx, secretWorkflowRule);
}

// src/packs/security-surface/index.ts
var SECURITY_SURFACE_PACK_ID = "security-surface@1";
var SECURITY_SURFACE_PACK = {
  schema: CHECK_PACK_SCHEMA,
  pack: SECURITY_SURFACE_PACK_ID,
  description: "Static GitHub Actions workflow checks: unreviewed tag deploys and unguarded branch secret reads.",
  checks: [
    {
      id: "security-surface/ci-unreviewed-tag-deploy",
      kind: "builtin",
      handler: "security-surface/ci-unreviewed-tag-deploy",
      description: "Fail when a workflow deploys on `push: tags` without a protected `environment:` gate and a main-ancestry check."
    },
    {
      id: "security-surface/ci-unprotected-secret-workflow",
      kind: "builtin",
      handler: "security-surface/ci-unprotected-secret-workflow",
      description: "Fail when a workflow triggered by arbitrary branch push or pull_request reads secrets.* without a protected `environment:` gate."
    }
  ]
};
async function runSecuritySurfaceHandler(handler, config, ctx) {
  switch (handler) {
    case "security-surface/ci-unreviewed-tag-deploy":
      return runCiUnreviewedTagDeployCheck(config, ctx);
    case "security-surface/ci-unprotected-secret-workflow":
      return runCiUnprotectedSecretWorkflowCheck(config, ctx);
    default:
      throw new GatesError("unknown_check", `Unknown built-in handler "${handler}"`);
  }
}

// src/packs/index.ts
var BUILTIN_PACKS = new Map([
  [LAUNCH_READINESS_PACK_ID, LAUNCH_READINESS_PACK],
  [SECURITY_SURFACE_PACK_ID, SECURITY_SURFACE_PACK],
  [DST_COVERAGE_PACK_ID, DST_COVERAGE_PACK]
]);
function listBuiltinPacks() {
  return [...BUILTIN_PACKS.values()];
}
function getBuiltinPack(ref) {
  return BUILTIN_PACKS.get(ref);
}
function loadCheckPack(ref, cwd) {
  const builtin = BUILTIN_PACKS.get(ref);
  if (builtin !== undefined)
    return builtin;
  const filePath = resolve7(cwd, ref);
  if (!existsSync8(filePath)) {
    throw new GatesError("unknown_pack", `Check pack "${ref}" not found in built-in registry or at ${filePath}`);
  }
  const source = readFileSync6(filePath, "utf8");
  return parseCheckPackYaml(source);
}
async function runBuiltinCheck(handler, config, ctx) {
  if (handler.startsWith("launch-readiness/")) {
    return runLaunchReadinessHandler(handler, config, ctx);
  }
  if (handler.startsWith("security-surface/")) {
    return runSecuritySurfaceHandler(handler, config, ctx);
  }
  if (handler.startsWith("dst-coverage/")) {
    return runDstCoverageHandler(handler, config, ctx);
  }
  throw new GatesError("unknown_check", `Unknown built-in check handler "${handler}"`);
}

// src/core/oidc-verify.ts
var MIN_RSA_BITS = 2048;
var CLOCK_SKEW_SECONDS = 60;
var isRecord17 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
async function importRsaKey(raw) {
  if (!isRecord17(raw) || raw.kty !== "RSA" || typeof raw.n !== "string" || typeof raw.e !== "string")
    return null;
  try {
    const jwk = { kty: "RSA", n: raw.n, e: raw.e };
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return key.algorithm.modulusLength >= MIN_RSA_BITS ? key : null;
  } catch {
    return null;
  }
}
async function verifyOidcToken(token, options) {
  const fail = (code, detail) => ({ ok: false, code, detail });
  const parsed = parseCompactJws(token);
  if (parsed === null || parsed.header.alg !== "RS256" || !parsed.header.kid)
    return fail("signature_invalid", "The OIDC token is not an RS256 JWS");
  const { kid } = parsed.header;
  const keys = isRecord17(options.jwks) && Array.isArray(options.jwks.keys) ? options.jwks.keys : [];
  const key = await importRsaKey(keys.find((k) => isRecord17(k) && k.kid === kid));
  if (key === null)
    return fail("signer_untrusted", "The OIDC token's key is not in the pinned key set");
  const signed = utf8Encode(`${parsed.headerSegment}.${parsed.payloadSegment}`);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, parsed.signature, signed)) {
    return fail("signature_invalid", "The OIDC token's signature is wrong");
  }
  const claims = parsed.payload;
  if (claims.iss !== options.iss)
    return fail("signer_untrusted", "The OIDC token comes from another issuer");
  if (claims.aud !== options.audience)
    return fail("signer_untrusted", "The OIDC token was not issued for this signing key");
  const { iat, exp } = claims;
  if (typeof iat !== "number" || typeof exp !== "number" || !Number.isInteger(iat) || !Number.isInteger(exp)) {
    return fail("signature_invalid", "The OIDC token has no usable times");
  }
  if (options.at < iat - CLOCK_SKEW_SECONDS || options.at >= exp)
    return fail("expired", "The OIDC token was not valid when the record was signed");
  return { ok: true, claims };
}

// src/core/attestation-provenance.ts
var OFFLINE_MANDATE_MAX_SECONDS = 8 * 3600;
var PINNED_WORKFLOW_RE = /^([\w.-]+\/[\w.-]+)\/\.github\/workflows\/[\w.-]+\.ya?ml@(refs\/(?:heads|tags)\/[^\s*?]+)$/;
var TRUSTED_EVENTS = new Set(["push", "schedule", "workflow_dispatch"]);
var isRecord18 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var refuse = (code, detail) => ({ ok: false, code, detail });
function fromIssuer(record, trust) {
  if (trust.issuer === undefined || trust.org_id === undefined)
    return refuse("signer_untrusted", "No issuer key set and organisation are pinned");
  const kid = parseCompactJws(record.signature.jws)?.header.kid;
  const keys = isRecord18(trust.issuer.jwks) && Array.isArray(trust.issuer.jwks.keys) ? trust.issuer.jwks.keys : [];
  const key = kid === undefined ? null : normalizeP256PublicJwk(keys.find((k) => isRecord18(k) && k.kid === kid));
  if (key === null)
    return refuse("signer_untrusted", "The signing key is not in the pinned issuer key set");
  return { ok: true, key, iss: trust.issuer.iss, runner_class: "tier-a:hermetic-sandbox" };
}
function workflowProblem(claims, workflows, subjectSha) {
  const pin = workflows.find((w) => w.repository === claims.repository && w.job_workflow_ref === claims.job_workflow_ref);
  const [, workflowRepo, workflowRef] = PINNED_WORKFLOW_RE.exec(pin?.job_workflow_ref ?? "") ?? [];
  if (pin === undefined || workflowRepo === undefined)
    return "The workflow is not pinned at a branch or tag";
  if (claims.ref_protected !== "true")
    return "The run's ref is not protected";
  if (workflowRepo === pin.repository && claims.ref !== workflowRef)
    return "The run's ref is not the pinned workflow's ref";
  if (!TRUSTED_EVENTS.has(claims.event_name))
    return "The run's event can bring in unreviewed code";
  if (claims.sha !== subjectSha)
    return "The run was for another commit";
  return null;
}
async function fromOidc(record, credential, trust, signedAt) {
  if (trust.oidc === undefined)
    return refuse("signer_untrusted", "No OIDC issuer is pinned");
  const { iss, jwks, workflows } = trust.oidc;
  const token = await verifyOidcToken(credential.token, { jwks, iss, audience: await jwkThumbprintUri(credential.jwk), at: signedAt });
  if (!token.ok)
    return token;
  const problem = workflowProblem(token.claims, workflows, record.subject_sha);
  if (problem !== null)
    return refuse("signer_untrusted", problem);
  return { ok: true, key: credential.jwk, iss, runner_class: "tier-b:oidc-runner" };
}
async function fromMandate(record, proof, trust, signedAt, claimed) {
  const pins = trust.mandate;
  if (pins === undefined)
    return refuse("signer_untrusted", "No Mandate root keys are pinned");
  const [tier, runnerClass, enrolledRootKeys] = claimed === "tier-b:oidc-runner" ? ["tier-b", claimed, pins.adminRootKeys ?? []] : ["tier-c", "tier-c:local-delegated", pins.enrolledRootKeys];
  const res = await verifyMandateOfflineProof(proof, {
    now: signedAt,
    enrolledRootKeys,
    ...pins.expectedRpId !== undefined ? { expectedRpId: pins.expectedRpId } : {},
    ...pins.expectedOrigin !== undefined ? { expectedOrigin: pins.expectedOrigin } : {}
  });
  if (!res.ok) {
    const code = res.code === "expired" ? "expired" : res.code === "root_key_not_enrolled" ? "signer_untrusted" : "signature_invalid";
    return refuse(code, `Mandate refused (${res.code}): ${res.detail}`);
  }
  if (signedAt < res.rootIat - CLOCK_SKEW_SECONDS)
    return refuse("expired", "The Mandate was issued after the record was signed");
  if (res.rootExp - res.rootIat > OFFLINE_MANDATE_MAX_SECONDS) {
    return refuse("signer_untrusted", `An offline Mandate may last at most ${OFFLINE_MANDATE_MAX_SECONDS} seconds`);
  }
  if (res.holderKey === null)
    return refuse("signer_untrusted", "The Mandate names no signing key");
  const wanted = { repo: pins.repository, pack: record.pack.replace("@", ":"), tier };
  const scope = res.scopes.find((raw) => {
    const parsed = parseMandateScope(raw);
    return parsed?.verb === "ci:attest" && parsed.params.size === 3 && Object.entries(wanted).every(([k, v]) => parsed.params.get(k) === v);
  });
  if (scope === undefined)
    return refuse("signer_untrusted", `The Mandate grants no ci:attest ${tier} for this repository and pack`);
  return {
    ok: true,
    key: res.holderKey,
    iss: await jwkThumbprintUri(res.rootKey),
    runner_class: runnerClass,
    mandate_proof: { kind: MANDATE_OFFLINE_PROOF_VERSION, chain_digest: res.chainDigest, root_digest: res.rootDigest, scope, depth: res.depth }
  };
}
async function deriveProvenance(record, trust, signedAt, claimed) {
  const { credential } = record.signature;
  if (credential === undefined)
    return fromIssuer(record, trust);
  return credential.kind === OIDC_CREDENTIAL_KIND ? fromOidc(record, credential, trust, signedAt) : fromMandate(record, credential.proof, trust, signedAt, claimed);
}

// src/core/attestation-verify.ts
var DAY = 86400;
var ATTESTATION_MAX_AGE_SECONDS = {
  "tier-a:hermetic-sandbox": 7 * DAY,
  "tier-b:oidc-runner": 7 * DAY,
  "tier-c:local-delegated": DAY
};
var CLAIM_KEYS = new Set([
  "attestation_sha",
  "inputs_sha",
  "env_digest",
  "check_id",
  "verdict",
  "runner_class",
  "iat",
  "exp",
  "iss",
  "org_id",
  "mandate_chain_digest",
  "demeter_run_id"
]);
var verifiedRecords = new WeakSet;
var skips = new WeakSet;
function deepFreeze(value) {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value))
      deepFreeze(child);
  }
  return value;
}
function mint(registry, value) {
  deepFreeze(value);
  registry.add(value);
  return value;
}
async function verify(raw, trust, now) {
  const refuse = (code, detail) => ({
    ok: false,
    tier: "tier-d",
    code,
    detail
  });
  const record = structuredClone(raw);
  if (canonicalJson(record).length > ATTESTATION_MAX_CHARS)
    return refuse("attestation_invalid", `The record exceeds ${ATTESTATION_MAX_CHARS} characters`);
  const parsed = await parseAttestationV3(record);
  if (!parsed.ok)
    return refuse(parsed.code, parsed.detail);
  const { attestation } = parsed;
  const claims = parseCompactJws(attestation.signature.jws)?.payload;
  if (claims === undefined)
    return refuse("signature_invalid", "The signature is not a compact JWS");
  if (Object.keys(claims).some((key) => !CLAIM_KEYS.has(key)))
    return refuse("signature_invalid", "The signature carries an unknown claim");
  if (!claimsMatchAttestation(claims, attestation))
    return refuse("signature_invalid", "The signed claims are not about this record");
  const { iat, exp } = claims;
  const signer = await deriveProvenance(attestation, trust, iat, claims.runner_class);
  if (!signer.ok)
    return refuse(signer.code, signer.detail);
  const jws = await verifyCompactEs256Jws(attestation.signature.jws, signer.key, ATTESTATION_JWS_TYP);
  if (!jws.ok)
    return refuse("signature_invalid", jws.detail);
  if (claims.runner_class !== signer.runner_class)
    return refuse("signer_untrusted", "The signer has not earned the runner class it claims");
  if (claims.iss !== signer.iss)
    return refuse("signer_untrusted", "The record names another issuer");
  if (claims.mandate_chain_digest !== signer.mandate_proof?.chain_digest)
    return refuse("signature_invalid", "The record names another Mandate chain");
  const tierA = signer.runner_class === "tier-a:hermetic-sandbox";
  if ((tierA || claims.org_id !== undefined) && (claims.org_id === undefined || claims.org_id !== trust.org_id)) {
    return refuse("signer_untrusted", "The record names another organisation");
  }
  if (tierA && (typeof claims.demeter_run_id !== "string" || claims.demeter_run_id.length === 0)) {
    return refuse("signer_untrusted", "A Tier-A record must name the Demeter run that produced it");
  }
  if (iat > now + CLOCK_SKEW_SECONDS || exp <= now)
    return refuse("expired", "The record is not valid at this time");
  if (now - iat >= ATTESTATION_MAX_AGE_SECONDS[signer.runner_class])
    return refuse("expired", "The record is older than its tier allows");
  const { mandate_proof: _unsigned, ...signature } = attestation.signature;
  const { mandate_proof } = signer;
  const verified = {
    attestation: { ...attestation, signature: mandate_proof === undefined ? signature : { ...signature, mandate_proof } },
    verified_tier: signer.runner_class,
    iss: signer.iss,
    ...mandate_proof !== undefined ? { mandate_proof } : {}
  };
  return { ok: true, verified: mint(verifiedRecords, verified) };
}
async function verifySignedAttestation(raw, trust, options = {}) {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  try {
    if (!Number.isFinite(now))
      throw new RangeError("now");
    return await verify(raw, trust, now);
  } catch {
    return { ok: false, tier: "tier-d", code: "attestation_invalid", detail: "The record or the trust settings could not be read" };
  }
}
function attestedSkip(verified, target) {
  const run = (reason) => ({ action: "run", reason });
  if (!verifiedRecords.has(verified))
    return run("signature_invalid");
  const { attestation, verified_tier } = verified;
  if (attestation.check_id !== target.check_id || attestation.pack !== target.pack)
    return run("check_mismatch");
  if (attestation.inputs_sha !== target.inputs_sha)
    return run("inputs_sha_mismatch");
  if (attestation.env_digest !== target.env_digest)
    return run("env_digest_mismatch");
  const floor = RUNNER_CLASSES.findIndex((name) => name.startsWith(`${target.min_tier}:`));
  if (RUNNER_CLASSES.indexOf(verified_tier) > floor)
    return run("tier_too_low");
  if (attestation.verdict !== "pass")
    return run("verdict_not_pass");
  const age = target.max_age;
  if (age !== undefined && !(age.now - (parseUtcSeconds(attestation.signed_at) ?? -Infinity) < age.seconds))
    return run("expired");
  const skip = { action: "skip", attested_from: attestation.subject_sha, attestation_sha: attestation.attestation_sha, verified_tier };
  return mint(skips, skip);
}
function isAttestedSkip(decision) {
  return typeof decision === "object" && decision !== null && skips.has(decision);
}

// src/runner/ast-grep-check.ts
function parseNdjsonFindings(stdout) {
  const diagnostics = [];
  for (const rawLine of stdout.split(`
`)) {
    const line = rawLine.trim();
    if (line.length === 0 || !line.startsWith("{"))
      continue;
    try {
      const item = JSON.parse(line);
      const sev = item.severity === "error" ? "error" : item.severity === "warning" ? "warning" : "info";
      diagnostics.push({
        code: item.ruleId ?? "ast_grep_finding",
        severity: sev,
        message: item.message ?? "ast-grep rule matched",
        ...typeof item.file === "string" ? { path: item.file } : {},
        ...typeof item.range?.start?.line === "number" ? { line: item.range.start.line + 1 } : {}
      });
    } catch {}
  }
  return diagnostics;
}
function runAstGrepCheck(check, ctx) {
  const argv = ["ast-grep", "scan"];
  if (check.config !== undefined)
    argv.push("-c", check.config);
  else if (check.rule !== undefined)
    argv.push("-r", check.rule);
  else if (check.inline_rules !== undefined)
    argv.push("--inline-rules", check.inline_rules);
  if (check.filter !== undefined)
    argv.push("--filter", check.filter);
  argv.push("--json=stream");
  if (check.paths !== undefined && check.paths.length > 0) {
    argv.push(...check.paths);
  } else {
    argv.push(".");
  }
  const res = runCommand(argv, {
    cwd: ctx.cwd,
    env: ctx.env,
    ...check.timeout_ms !== undefined ? { timeoutMs: check.timeout_ms } : {}
  });
  if (res.notFound) {
    return {
      verdict: "fail",
      evidence: {
        kind: "ast-grep",
        summary: "ast-grep binary not found on PATH",
        diagnostics: [{ code: "ast_grep_unavailable", severity: "error", message: "Install ast-grep to run ast-grep checks" }]
      }
    };
  }
  const diagnostics = parseNdjsonFindings(res.stdout);
  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const passed = res.status === 0 && errorCount === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "ast-grep",
      summary: passed ? `ast-grep scan clean (${diagnostics.length} non-blocking finding(s))` : `ast-grep reported ${errorCount > 0 ? `${errorCount} error(s)` : `exit code ${res.status}`}`,
      details: { exit_code: res.status, findings: diagnostics.length, errors: errorCount },
      ...diagnostics.length > 0 ? { diagnostics } : {},
      ...!passed && res.stderr.length > 0 ? { stderr: res.stderr } : {}
    }
  };
}

// src/core/attestation-sign.ts
var ES256 = { name: "ECDSA", namedCurve: "P-256" };
async function createSigningKey() {
  const pair = await crypto.subtle.generateKey(ES256, false, ["sign", "verify"]);
  const jwk = normalizeP256PublicJwk(await crypto.subtle.exportKey("jwk", pair.publicKey));
  if (jwk === null)
    throw new GatesError("signature_invalid", "WebCrypto returned no P-256 public key");
  return { privateKey: pair.privateKey, jwk, kid: await jwkThumbprint(jwk) };
}
async function importSigningKey(raw) {
  const { kty, crv, x, y, d } = raw ?? {};
  const jwk = normalizeP256PublicJwk({ kty, crv, x, y });
  if (jwk === null || typeof d !== "string")
    throw new GatesError("signature_invalid", "The signing key must be a P-256 private JWK");
  let privateKey;
  try {
    privateKey = await crypto.subtle.importKey("jwk", { ...jwk, d }, ES256, false, ["sign"]);
  } catch {
    throw new GatesError("signature_invalid", "The signing key could not be imported");
  }
  return { privateKey, jwk, kid: await jwkThumbprint(jwk) };
}
function oidcSigner(key, token) {
  const iss = parseCompactJws(token)?.payload.iss;
  if (typeof iss !== "string")
    throw new GatesError("oidc_token_unavailable", "The OIDC token names no issuer");
  return { privateKey: key.privateKey, kid: key.kid, iss, runner_class: "tier-b:oidc-runner", credential: { kind: OIDC_CREDENTIAL_KIND, token, jwk: key.jwk } };
}
async function mandateSigner(key, proof, options = {}) {
  const res = await verifyMandateOfflineProof(proof, { allowUnenrolledRoot: true, ...options.now !== undefined ? { now: options.now } : {} });
  if (!res.ok)
    throw new GatesError("mandate_verification_failed", `Mandate refused (${res.code}): ${res.detail}`);
  if (res.holderKey?.x !== key.jwk.x || res.holderKey.y !== key.jwk.y) {
    throw new GatesError("mandate_verification_failed", "The Mandate was delegated to another key");
  }
  return {
    privateKey: key.privateKey,
    kid: key.kid,
    iss: await jwkThumbprintUri(res.rootKey),
    runner_class: options.tier === "tier-b" ? "tier-b:oidc-runner" : "tier-c:local-delegated",
    mandate_proof: { kind: MANDATE_OFFLINE_PROOF_VERSION, chain_digest: res.chainDigest, root_digest: res.rootDigest, scope: res.scopes[0], depth: res.depth },
    credential: { kind: MANDATE_OFFLINE_PROOF_VERSION, proof }
  };
}
async function signAttestation(record, signer) {
  const { privateKey, kid, mandate_proof, credential, ...identity } = signer;
  const claims = attestationClaims(record, {
    ...identity,
    ...mandate_proof !== undefined ? { mandate_chain_digest: mandate_proof.chain_digest } : {}
  });
  const segment = (value) => base64UrlEncode(utf8Encode(canonicalJson(value)));
  const signed = `${segment({ alg: "ES256", typ: ATTESTATION_JWS_TYP, kid })}.${segment(claims)}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, utf8Encode(signed));
  const jws = `${signed}.${base64UrlEncode(new Uint8Array(sig))}`;
  if (jws.length > MAX_JWS_LENGTH)
    throw new GatesError("signature_invalid", `The signature exceeds ${MAX_JWS_LENGTH} characters`);
  const signedRecord = {
    ...record,
    signature: {
      alg: "ES256",
      jws,
      ...mandate_proof !== undefined ? { mandate_proof } : {},
      ...credential !== undefined ? { credential } : {}
    }
  };
  if (canonicalJson(signedRecord).length > ATTESTATION_MAX_CHARS) {
    throw new GatesError("attestation_invalid", `The signed record exceeds ${ATTESTATION_MAX_CHARS} characters: make the check print less`);
  }
  return signedRecord;
}

// src/runner/check-address.ts
import { readFileSync as readFileSync7, readlinkSync as readlinkSync2 } from "node:fs";
import { join as join9, posix as posix2 } from "node:path";

// src/core/glob.ts
var REGEX_SPECIAL = /[.+^$()|[\]\\]/g;
function normalizePath(input) {
  return input.replaceAll("\\", "/").replace(/^\.\//, "");
}
function expandBraces(pattern) {
  const start = pattern.indexOf("{");
  if (start === -1)
    return [pattern];
  const end = pattern.indexOf("}", start + 1);
  if (end === -1)
    return [pattern];
  const prefix = pattern.slice(0, start);
  const suffix = pattern.slice(end + 1);
  const options = pattern.slice(start + 1, end).split(",");
  const expanded = [];
  for (const opt of options) {
    for (const tail of expandBraces(suffix)) {
      expanded.push(`${prefix}${opt}${tail}`);
    }
  }
  return expanded;
}
function globToRegExp(rawPattern) {
  const pattern = normalizePath(rawPattern);
  let re = "^";
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === "*") {
      if (pattern[i + 1] === "*") {
        if (pattern[i + 2] === "/") {
          re += "(?:[\\s\\S]*/)?";
          i += 3;
        } else {
          re += "[\\s\\S]*";
          i += 2;
        }
      } else {
        re += "[^/]*";
        i += 1;
      }
    } else if (ch === "?") {
      re += "[^/]";
      i += 1;
    } else {
      re += ch.replace(REGEX_SPECIAL, "\\$&");
      i += 1;
    }
  }
  re += "$";
  return new RegExp(re);
}
function matchGlob(pattern, candidate) {
  const normCandidate = normalizePath(candidate);
  const variants = expandBraces(normalizePath(pattern));
  return variants.some((v) => globToRegExp(v).test(normCandidate));
}
function matchesGlobList(patterns, candidate) {
  if (patterns.length === 0)
    return false;
  let matched = false;
  for (const raw of patterns) {
    if (raw.startsWith("!")) {
      const inner = raw.slice(1);
      if (matched && inner.length > 0 && matchGlob(inner, candidate)) {
        matched = false;
      }
    } else if (!matched && matchGlob(raw, candidate)) {
      matched = true;
    }
  }
  return matched;
}

// src/runner/sealed-tree.ts
import { lstatSync as lstatSync2, readdirSync as readdirSync6, readlinkSync, realpathSync as realpathSync2 } from "node:fs";
import { devNull } from "node:os";
import { join as join8 } from "node:path";
var GIT_TIMEOUT_MS = 120000;
var GIT_MAX_BUFFER = 256 * 1024 * 1024;

class Unsealed extends Error {
}
function gitEnv(env) {
  const clean = Object.fromEntries(Object.entries(env).filter(([name]) => !name.startsWith("GIT_")));
  return { ...clean, GIT_NO_REPLACE_OBJECTS: "1", GIT_OPTIONAL_LOCKS: "0", LC_ALL: "C" };
}
function read(cwd, env) {
  const git = (args, input, allowed = [0]) => {
    const res = runCommand(["git", "-c", "core.fsmonitor=false", ...args], {
      cwd,
      env: gitEnv(env),
      timeoutMs: GIT_TIMEOUT_MS,
      maxBuffer: GIT_MAX_BUFFER,
      raw: true,
      ...input !== undefined ? { input } : {}
    });
    if (!allowed.includes(res.status))
      throw new Unsealed(`git ${args.find((arg) => /^[a-z]+-?[a-z]+$/.test(arg))} failed`);
    return res.stdout;
  };
  const list = (out) => out.split("\x00").filter(Boolean);
  if (realpathSync2(git(["rev-parse", "--show-toplevel"]).replace(/\r?\n$/, "")) !== realpathSync2(cwd)) {
    throw new Unsealed("the working directory is not the repository root");
  }
  const subject_sha = git(["rev-parse", "--verify", "HEAD^{commit}"]).trim();
  const files = list(git(["ls-tree", "-r", "-z", "--full-tree", subject_sha])).map((row) => {
    const tab = row.indexOf("\t");
    const [mode, , blob_sha] = row.slice(0, tab).split(" ");
    return { mode, path: row.slice(tab + 1), blob_sha };
  });
  if (git(["status", "--porcelain", "--untracked-files=all", "--ignore-submodules=none"]) !== "")
    throw new Unsealed("git status is not clean");
  const tracked = new Set(files.map((f) => f.path));
  const known = (path) => tracked.has(path) || process.platform === "darwin" && tracked.has(path.normalize("NFC"));
  const extra = walk(cwd).filter((path) => !known(path));
  const ignored = new Set;
  if (extra.length > 0) {
    const strict = ["-c", `core.excludesFile=${devNull}`, "-c", "core.ignoreCase=false"];
    const fields = git([...strict, "check-ignore", "-v", "-z", "--no-index", "--stdin"], extra.map((path) => `${path}\x00`).join(""), [0, 1]).split("\x00");
    for (let i = 0;i + 3 < fields.length; i += 4) {
      const [source, , pattern, path] = fields.slice(i, i + 4);
      if (/(?:^|\/)\.gitignore$/.test(source) && tracked.has(source) && !pattern.startsWith("!"))
        ignored.add(path);
    }
  }
  const hidden = extra.find((path) => !ignored.has(path));
  if (hidden !== undefined)
    throw new Unsealed(`${hidden} is neither tracked nor ignored by a tracked .gitignore`);
  const regular = [];
  for (const file of files) {
    const full = join8(cwd, file.path);
    const st = lstatSync2(full, { throwIfNoEntry: false });
    const differs = new Unsealed(`${file.path} differs from HEAD`);
    if (file.mode === "120000") {
      if (!st?.isSymbolicLink() || git(["hash-object", "--stdin"], readlinkSync(full)).trim() !== file.blob_sha)
        throw differs;
    } else if (file.mode === "100644" || file.mode === "100755") {
      if (!st?.isFile() || process.platform !== "win32" && (st.mode & 64) !== 0 !== (file.mode === "100755"))
        throw differs;
      if (/[\r\n]/.test(file.path))
        throw new Unsealed("a path contains a line break");
      regular.push(file);
    } else {
      throw new Unsealed(`${file.path} is a submodule`);
    }
  }
  const hashes = git(["hash-object", "--no-filters", "--stdin-paths"], regular.map((f) => `./${f.path}
`).join("")).split(`
`);
  const changed = regular.find((file, i) => hashes[i] !== file.blob_sha);
  if (changed !== undefined)
    throw new Unsealed(`${changed.path} differs from HEAD`);
  return { subject_sha, files };
}
function walk(root) {
  const found = [];
  const pending = [""];
  for (let dir = pending.pop();dir !== undefined; dir = pending.pop()) {
    for (const entry of readdirSync6(join8(root, dir), { withFileTypes: true })) {
      const path = `${dir}${entry.name}`;
      if (path === ".git")
        continue;
      if (entry.isDirectory())
        pending.push(`${path}/`);
      else
        found.push(path);
    }
  }
  return found;
}
function readSealedTree(cwd, env = process.env) {
  try {
    return { ok: true, tree: read(cwd, env) };
  } catch (error) {
    return { ok: false, reason: error instanceof Unsealed ? error.message : "the working tree could not be read" };
  }
}

// src/runner/workspace-closure.ts
import { posix } from "node:path";
var LOCKFILES = new Set(["bun.lock", "bun.lockb", "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock"]);
var ROOT_CONFIG_RE = /^(?:package\.json|\.npmrc|\.yarnrc(?:\.yml)?|\.pnp\.c?js|\.pnpmfile\.cjs|pnpm-workspace\.yaml|bunfig\.toml|tsconfig[^/]*\.json|\.(?:bun|node)-version|\.nvmrc|\.tool-versions)$/;
var PATCH_DIRS = ["patches/", ".yarn/patches/"];
var DEPENDENCY_KEYS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies", "overrides", "resolutions"];
var CATALOG_KEYS = ["catalog", "catalogs"];
var PATH_SPEC_RE = /^(?:(?:file|link|portal|exec):(.*)|(\..*|~?\/.*|[A-Za-z]:[\\/].*|[^:]*\.(?:tgz|tar|tar\.gz)))$/is;
var GITHUB_SHORTHAND_RE = /^[^/:#]+\/[^/:#]+(?:#.*)?$/;
var UNSUPPORTED_GLOB_RE = /[[\]()\\]|\{[^}]*(?:\{|\.\.)/;
var ALIAS_RE = /^((?:@[^/@]+\/)?[^/@]+)(?:@|$)/;
var isRecord19 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var strings = (v) => Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
var unresolved = (detail) => new GatesError("inputs_unresolved", detail);
function specs(value) {
  if (!isRecord19(value))
    return [];
  return Object.entries(value).flatMap(([name, spec]) => typeof spec === "string" ? [[name, spec]] : specs(spec));
}
var selected = (key) => /((?:@[^/@]+\/)?[^/@]+)(?:@[^/]*)?$/.exec(key.split(">").pop())?.[1] ?? key;
function workspaceInputs(tracked, readText, target) {
  const files = new Set(tracked);
  const manifest = (path) => {
    try {
      const value = JSON.parse(readText(path));
      if (isRecord19(value))
        return value;
    } catch {}
    throw unresolved(`${path} is not a JSON object`);
  };
  if (!files.has("package.json"))
    throw unresolved("workspace_package needs a package.json at the repository root");
  if (!tracked.some((path) => LOCKFILES.has(path)))
    throw unresolved("workspace_package needs a tracked lockfile at the repository root");
  const root = manifest("package.json");
  const workspaces = isRecord19(root.workspaces) ? root.workspaces : {};
  const pnpm = isRecord19(root.pnpm) ? root.pnpm : {};
  const yaml = (path) => {
    if (!files.has(path))
      return {};
    try {
      const doc = $parse(readText(path), { maxAliasCount: 25 });
      return isRecord19(doc) ? doc : {};
    } catch {
      throw unresolved(`${path} is not valid YAML`);
    }
  };
  const shared = yaml("pnpm-workspace.yaml");
  const yarn = yaml(".yarnrc.yml");
  const patterns = [...strings(root.workspaces), ...strings(workspaces.packages), ...strings(shared.packages)];
  const odd = patterns.find((p) => UNSUPPORTED_GLOB_RE.test(p));
  if (odd !== undefined)
    throw unresolved(`The workspace pattern ${odd} uses glob syntax this version cannot read`);
  const manifests = patterns.map((p) => p.replace(/^(!?)(?:\.\/)?(.*?)\/*$/, "$1$2/package.json"));
  const packages = new Map;
  for (const path of tracked) {
    if (path.endsWith("/package.json") && matchesGlobList(manifests, path))
      packages.set(posix.dirname(path), manifest(path));
  }
  if (!packages.has(target))
    throw unresolved(`${target} is not a workspace package`);
  const reached = new Map([[".", root], [target, packages.get(target)]]);
  const extra = new Set;
  let everything = false;
  const add = (dir) => {
    if (dir === ".")
      everything = true;
    else if (!reached.has(dir))
      reached.set(dir, packages.get(dir) ?? (files.has(`${dir}/package.json`) ? manifest(`${dir}/package.json`) : {}));
  };
  const addPath = (from, path) => {
    const clean = posix.normalize(path).replace(/(.)\/$/, "$1");
    if (posix.isAbsolute(clean) || /^(?:~|[A-Za-z]:|\.\.(?:\/|$))/.test(clean))
      throw unresolved(`${from} depends on a path outside the repository`);
    if (files.has(clean))
      extra.add(clean);
    else if (clean === "." || tracked.some((file) => file.startsWith(`${clean}/`)))
      add(clean);
    else
      throw unresolved(`${from} depends on ${clean}, whose files are not tracked`);
  };
  const addNamed = (name) => {
    let found = false;
    for (const [dir, pkg] of [[".", root], ...packages]) {
      if (pkg.name !== name)
        continue;
      add(dir);
      found = true;
    }
    return found;
  };
  const addSpec = (dir, name, spec) => {
    const from = `${dir === "." ? "" : `${dir}/`}package.json`;
    const path = PATH_SPEC_RE.exec(spec);
    if (path !== null) {
      const to = path[1] ?? path[2];
      return addPath(from, /^(?:[/~]|[A-Za-z]:)/.test(to) ? to : posix.join(dir, to));
    }
    if (spec.includes("/") && !spec.includes(":")) {
      const to = posix.join(dir, spec);
      if (!GITHUB_SHORTHAND_RE.test(spec) || files.has(to) || tracked.some((file) => file.startsWith(`${to}/`)))
        return addPath(from, to);
    }
    if (spec.startsWith("patch:")) {
      let inner;
      try {
        inner = decodeURIComponent(spec.slice("patch:".length).split("#")[0]);
      } catch {
        throw unresolved(`${from} has a malformed patch for ${name}`);
      }
      const patched = ALIAS_RE.exec(inner)?.[1];
      if (patched !== undefined && inner.length > patched.length + 1)
        addSpec(dir, patched, inner.slice(patched.length + 1));
      for (const part of (spec.split("#")[1] ?? "").split("&")) {
        const patch = part.replace(/^optional!/, "").replace(/^~(?=builtin<)/, "").replace(/::.*$/, "");
        if (patch !== "" && !patch.startsWith("builtin<"))
          addPath(from, patch.startsWith("~/") ? patch.slice(2) : posix.join(dir, patch));
      }
      return;
    }
    const byName = addNamed(selected(name));
    if (spec.startsWith("npm:"))
      addNamed(ALIAS_RE.exec(spec.slice(4))?.[1] ?? "");
    if (!spec.startsWith("workspace:"))
      return;
    const rest = spec.slice("workspace:".length);
    if (/^\.{1,2}(?:\/|$)/.test(rest))
      return addPath(from, posix.join(dir, rest));
    if (packages.has(rest))
      return add(rest);
    if (!addNamed(ALIAS_RE.exec(rest)?.[1] ?? "") && !byName)
      throw unresolved(`${from} depends on workspace package ${name}, which does not exist`);
  };
  for (const from of [root, workspaces, pnpm, shared, yarn]) {
    for (const [name, spec] of [...CATALOG_KEYS, "overrides", "packageExtensions"].flatMap((key) => specs(from[key])))
      addSpec(".", name, spec);
    for (const [, patch] of specs(from.patchedDependencies))
      addPath("package.json", patch);
  }
  for (const [dir, json] of reached) {
    for (const [name, spec] of DEPENDENCY_KEYS.flatMap((key) => specs(json[key])))
      addSpec(dir, name, spec);
  }
  if (everything)
    return files;
  const prefixes = [...PATCH_DIRS, ...[...reached.keys()].filter((dir) => dir !== ".").map((dir) => `${dir}/`)];
  return new Set(tracked.filter((path) => LOCKFILES.has(path) || ROOT_CONFIG_RE.test(path) || extra.has(path) || prefixes.some((prefix) => path.startsWith(prefix))));
}

// src/runner/check-address.ts
var unresolved2 = (detail) => new GatesError("inputs_unresolved", detail);
var VERSION_RE2 = /(?:^|[^0-9A-Za-z.])v?([0-9]+(?:\.[0-9A-Za-z+-]+)+)/;
function allowedNames(check) {
  const names = [...new Set([...check.env_allowlist ?? [], ...check.inputs?.env_profile.env_allowlist ?? []])];
  if (names.some((name) => SIGNING_ENV_RE.test(name)))
    throw unresolved2(`${check.id} would pass the signing token to the check`);
  return names;
}
function addressedRun(check, env) {
  const names = allowedNames(check);
  const kept = ["PATH", "HOME", "SYSTEMROOT", ...names].map((name) => [name, env[name]]);
  return { check: { ...check, env_allowlist: names }, env: Object.fromEntries(kept) };
}
function runtimeVersion(cwd, env, name) {
  const res = runCommand([name, "--version"], { cwd, env: { ...env }, timeoutMs: 30000 });
  const version = res.status === 0 ? VERSION_RE2.exec(res.stdout.split(`
`)[0] ?? "")?.[1] : undefined;
  if (version === undefined)
    throw unresolved2(`${name} --version did not print an exact version`);
  return version;
}
function refuseOutsideLinks(cwd, selected, tracked) {
  const paths = new Set(selected.map((f) => f.path));
  for (const link of selected.filter((f) => f.mode === "120000")) {
    const to = readlinkSync2(join9(cwd, link.path));
    const target = posix2.join(posix2.dirname(link.path), to).replace(/\/$/, "");
    const behind = posix2.isAbsolute(to) ? [] : tracked.filter((f) => f.path === target || f.path.startsWith(`${target}/`));
    if (behind.length === 0 || behind.some((f) => !paths.has(f.path)))
      throw unresolved2(`${link.path} links to files that are not inputs`);
  }
}
function selectInputs(cwd, check, tracked) {
  const { inputs } = check;
  if (inputs === undefined)
    throw unresolved2(`${check.id} declares no inputs`);
  const chosen = new Set;
  if (inputs.workspace_package !== undefined) {
    const read = (path) => readFileSync7(join9(cwd, path), "utf8");
    for (const path of workspaceInputs(tracked.map((f) => f.path), read, inputs.workspace_package))
      chosen.add(path);
  }
  const globs = inputs.paths ?? [];
  for (const glob of globs) {
    if (!glob.startsWith("!") && !tracked.some((f) => matchesGlobList([glob], f.path)))
      throw unresolved2(`${glob} matches no tracked file`);
  }
  const files = tracked.filter((f) => chosen.has(f.path) || matchesGlobList(globs, f.path));
  refuseOutsideLinks(cwd, files, tracked);
  return files;
}
async function addressCheck(cwd, check, env = process.env) {
  const sealed = readSealedTree(cwd, env);
  if (!sealed.ok)
    throw new GatesError("dirty_tree", `The working tree does not match HEAD: ${sealed.reason}`);
  const files = selectInputs(cwd, check, sealed.tree.files);
  const profile = check.inputs.env_profile;
  const os_arch = `${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`;
  if (profile.os_arch !== undefined && profile.os_arch !== os_arch)
    throw unresolved2(`${check.id} is declared for ${profile.os_arch}, and this is ${os_arch}`);
  const run = addressedRun(check, env);
  return {
    subject_sha: sealed.tree.subject_sha,
    inputs_sha: await computeInputsSha({ check: { ...check }, files }),
    env_digest: await computeEnvDigest({
      os_arch,
      runtimes: Object.fromEntries(profile.runtime.map((name) => [name, runtimeVersion(cwd, run.env, name)])),
      env: Object.fromEntries(allowedNames(check).map((name) => [name, env[name] ?? null]))
    }),
    files
  };
}

// src/runner/shell-check.ts
import { resolve as resolve8 } from "node:path";
function selectEnv(source, allowlist) {
  if (allowlist === undefined)
    return { ...source };
  const out = buildCleanEnv(source, source.HOME ?? "/tmp");
  for (const key of allowlist) {
    const val = source[key];
    if (val !== undefined)
      out[key] = val;
  }
  return out;
}
function runShellCheck(check, ctx) {
  const cwd = check.cwd !== undefined ? resolve8(ctx.cwd, check.cwd) : ctx.cwd;
  const argv = check.command !== undefined ? check.command : ["bash", "-euo", "pipefail", "-c", check.run];
  const env = selectEnv(ctx.env, check.env_allowlist);
  const res = runCommand(argv, {
    cwd,
    env,
    ...check.timeout_ms !== undefined ? { timeoutMs: check.timeout_ms } : {}
  });
  if (res.timedOut) {
    return {
      verdict: "fail",
      evidence: {
        kind: "check-output",
        summary: `Shell check timed out after ${check.timeout_ms ?? 120000}ms`,
        diagnostics: [{ code: "check_timeout", severity: "error", message: "Command exceeded timeout" }],
        ...res.stdout.length > 0 ? { stdout: res.stdout } : {},
        ...res.stderr.length > 0 ? { stderr: res.stderr } : {}
      }
    };
  }
  if (res.notFound) {
    return {
      verdict: "fail",
      evidence: {
        kind: "check-output",
        summary: `Executable not found: ${argv[0] ?? ""}`,
        diagnostics: [{ code: "check_failed", severity: "error", message: `Command "${argv[0] ?? ""}" not found on PATH` }]
      }
    };
  }
  const passed = res.status === 0;
  return {
    verdict: passed ? "pass" : "fail",
    evidence: {
      kind: "check-output",
      summary: passed ? "Shell check exited 0" : `Shell check exited ${res.status}`,
      details: { exit_code: res.status },
      ...passed ? {} : { diagnostics: [{ code: "check_failed", severity: "error", message: `Exited with status ${res.status}` }] },
      ...res.stdout.length > 0 ? { stdout: res.stdout } : {},
      ...res.stderr.length > 0 ? { stderr: res.stderr } : {}
    }
  };
}

// src/runner/attest-check.ts
async function attestCheck(options) {
  const { cwd, pack, check, actor } = options;
  const env = options.env ?? process.env;
  const address = await addressCheck(cwd, check, env);
  const run = addressedRun(check, env);
  const result = runShellCheck(run.check, { cwd, subjectSha: address.subject_sha, actor, changedFiles: [], env: run.env });
  const after = await addressCheck(cwd, check, env);
  if (after.subject_sha !== address.subject_sha || after.inputs_sha !== address.inputs_sha || after.env_digest !== address.env_digest) {
    throw new GatesError("dirty_tree", "The commit or the environment changed while the check ran");
  }
  const signer = await options.signer();
  const now = options.now?.() ?? Math.floor(Date.now() / 1000);
  const record = await emitAttestationV3({
    subject_sha: address.subject_sha,
    inputs_sha: address.inputs_sha,
    env_digest: address.env_digest,
    check_id: check.id,
    pack,
    verdict: result.verdict,
    actor,
    evidence: result.evidence,
    signed_at: formatUtcSeconds(now),
    expires_at: formatUtcSeconds(now + (options.lifetimeSeconds ?? ATTESTATION_MAX_AGE_SECONDS[signer.runner_class]))
  });
  return signAttestation(record, signer);
}

// src/core/attestation-hosted.ts
var HOSTED_CONTRACT = "gates-attestations/v1";
var HOSTED_TARGETS_MAX = 100;
var REASON_RE = /^[a-z_]{1,64}$/;
var isRecord20 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function hostedEndpoint(apiUrl, suffix) {
  let url;
  try {
    url = new URL(apiUrl);
  } catch {
    return { error: "Malformed --api-url" };
  }
  if (url.username !== "" || url.password !== "")
    return { error: "--api-url must not embed credentials" };
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    return { error: `Refusing insecure --api-url protocol "${url.protocol}" (use https:// or loopback)` };
  }
  const base = url.pathname.replace(/\/+$/, "").replace(/\/v1\/gates\/attestations$/, "");
  url.pathname = `${base}/v1/gates/attestations${suffix}`;
  url.search = "";
  url.hash = "";
  return url.toString();
}
function parseLookupReply(raw, targets) {
  if (!isRecord20(raw) || raw.contract !== HOSTED_CONTRACT || !Array.isArray(raw.results) || raw.results.length !== targets.length)
    return null;
  const results = [];
  for (const [i, item] of raw.results.entries()) {
    if (!isRecord20(item) || item.check_id !== targets[i].check_id)
      return null;
    if (item.status === "hit" && isRecord20(item.attestation))
      results.push({ status: "hit", attestation: item.attestation });
    else if (item.status === "miss" && typeof item.reason === "string" && REASON_RE.test(item.reason)) {
      results.push({ status: "miss", reason: item.reason });
    } else
      return null;
  }
  return results;
}

// src/runner/hosted-io.ts
var TIMEOUT_MS = 1e4;
var LOOKUP_REPLY_MAX_BYTES = 16 * 1024 * 1024;
var SMALL_REPLY_MAX_BYTES = 64 * 1024;
var UPLOAD_CHUNK_MAX_BYTES = 200 * 1024;
var CODE_RE = /^[a-z0-9_]{1,64}$/;
var fail8 = (detail) => ({ ok: false, detail });
function errorCode(body) {
  try {
    const data = JSON.parse(body);
    return typeof data?.code === "string" && CODE_RE.test(data.code) ? `, ${data.code}` : "";
  } catch {
    return "";
  }
}
function exchangeJson({ url, token, body, timeoutMs, maxBytes }) {
  const exchange = HeraHttp.requestBytes({
    url,
    method: body === undefined ? "GET" : "POST",
    headers: {
      accept: "application/json, application/problem+json",
      ...token !== undefined ? { authorization: `Bearer ${token}` } : {},
      ...body !== undefined ? { "content-type": "application/json" } : {}
    },
    ...body !== undefined ? { body } : {},
    redirect: "refuse",
    timeoutMs,
    maxBytes
  }).pipe(map4((res) => {
    try {
      return { ok: true, value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(res.bytes)) };
    } catch {
      return fail8(`malformed reply (HTTP ${res.status})`);
    }
  }), catch_2((error) => {
    const { status } = error;
    const reason = error._tag === "HeraHttpError" ? error.reason : undefined;
    if (reason === "RedirectRefused")
      return succeed5(fail8(`refused a redirect (HTTP ${status})`));
    if (reason === "Timeout")
      return succeed5(fail8("timed out"));
    if (status !== undefined) {
      const text = error._tag === "HeraHttpError" ? error.body ?? "" : "";
      return succeed5(fail8(`HTTP ${status}${errorCode(text)}`));
    }
    return succeed5(fail8(reason === "PayloadTooLarge" ? "reply over the size limit" : "network error"));
  }));
  return runPromise2(exchange).catch(() => fail8("request could not be sent"));
}
function endpointOrThrow(apiUrl, suffix) {
  const endpoint = hostedEndpoint(apiUrl, suffix);
  if (typeof endpoint !== "string")
    throw new GatesError("http_url_invalid", endpoint.error);
  return endpoint;
}
function assertHostedUrl(hosted) {
  endpointOrThrow(hosted.apiUrl, "");
}
async function lookupAttestations(hosted, targets) {
  const url = endpointOrThrow(hosted.apiUrl, "/lookup");
  const results = [];
  for (let at = 0;at < targets.length; at += HOSTED_TARGETS_MAX) {
    const chunk = targets.slice(at, at + HOSTED_TARGETS_MAX);
    const reply = await exchangeJson({
      url,
      token: hosted.token,
      body: JSON.stringify({ targets: chunk }),
      timeoutMs: hosted.timeoutMs ?? TIMEOUT_MS,
      maxBytes: LOOKUP_REPLY_MAX_BYTES
    });
    if (!reply.ok)
      return reply;
    const parsed = parseLookupReply(reply.value, chunk);
    if (parsed === null)
      return fail8("reply does not follow gates-attestations/v1");
    results.push(...parsed);
  }
  return { ok: true, value: results };
}
async function uploadAttestations(hosted, records) {
  const url = endpointOrThrow(hosted.apiUrl, "");
  const chunks = [];
  let size = 0;
  for (const record of records) {
    const bytes = new TextEncoder().encode(JSON.stringify(record)).byteLength;
    const last = chunks.at(-1);
    if (last === undefined || last.length >= HOSTED_TARGETS_MAX || size + bytes > UPLOAD_CHUNK_MAX_BYTES) {
      chunks.push([record]);
      size = bytes;
    } else {
      last.push(record);
      size += bytes;
    }
  }
  const failures = [];
  for (const chunk of chunks) {
    const reply = await exchangeJson({
      url,
      token: hosted.token,
      body: JSON.stringify(await buildAttestationBundleV3(chunk)),
      timeoutMs: hosted.timeoutMs ?? TIMEOUT_MS,
      maxBytes: SMALL_REPLY_MAX_BYTES
    });
    if (!reply.ok)
      failures.push(`attestation_upload_failed: ${chunk.length} record(s) not stored (${reply.detail})`);
  }
  return failures;
}
async function reportAuditMismatches(hosted, reports) {
  const url = endpointOrThrow(hosted.apiUrl, "");
  const failures = [];
  for (const report of reports) {
    const reply = await exchangeJson({
      url,
      token: hosted.token,
      body: JSON.stringify(report),
      timeoutMs: hosted.timeoutMs ?? TIMEOUT_MS,
      maxBytes: SMALL_REPLY_MAX_BYTES
    });
    if (!reply.ok)
      failures.push(`attestation_upload_failed: audit mismatch of ${report.check_id} not reported (${reply.detail})`);
  }
  return failures;
}
async function fetchJwks(url, timeoutMs = TIMEOUT_MS) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return fail8("malformed jwks_url");
  }
  const loopback = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname === "[::1]";
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && loopback))
    return fail8("jwks_url must be https");
  if (parsed.username !== "" || parsed.password !== "")
    return fail8("jwks_url must not embed credentials");
  return exchangeJson({ url: parsed.toString(), timeoutMs, maxBytes: SMALL_REPLY_MAX_BYTES });
}

// src/runner/mandate-check.ts
import { existsSync as existsSync10, readFileSync as readFileSync9 } from "node:fs";
import { resolve as resolve10 } from "node:path";

// src/runner/pinned-mandate.ts
var isRecord21 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var rejected = (detail) => ({ ok: false, code: "mandate_verification_failed", detail });
async function verifyPinnedMandate(doc, pins, terms, ctx) {
  if (isRecord21(doc) && doc.version === MANDATE_OFFLINE_PROOF_VERSION) {
    const enrolledRootKeys = isRecord21(pins.jwks) && Array.isArray(pins.jwks.keys) ? pins.jwks.keys : [];
    const now = ctx.env.GATES_MANDATE_NOW !== undefined ? Number(ctx.env.GATES_MANDATE_NOW) : undefined;
    const res = await verifyMandateOfflineProof(doc, { ...terms, enrolledRootKeys, ...now !== undefined && Number.isFinite(now) ? { now } : {} });
    if (!res.ok)
      return rejected(`Mandate proof rejected (${res.code}): ${res.detail}`);
    const proof = { chain_digest: res.chainDigest, root_digest: res.rootDigest, scope: res.coveredBy ?? res.scopes[0], depth: res.depth };
    return { ok: true, proof: { kind: MANDATE_OFFLINE_PROOF_VERSION, ...proof }, delegated: res.depth > 0 };
  }
  const stamp = await verifyMandateStamp(doc, pins.jwks, {
    ...terms.requiredScope !== undefined ? { requiredScope: terms.requiredScope } : {},
    ...pins.orgId !== undefined ? { expectedOrgId: pins.orgId } : {},
    ...pins.issuer !== undefined ? { expectedIssuer: pins.issuer } : {}
  });
  if (!stamp.verified)
    return rejected(`MandateStamp rejected (${stamp.reason})`);
  if (pins.orgId === undefined) {
    const detail = "No organisation is pinned for this MandateStamp: set receipts.expected_org_id in the policy, or expected_org_id on the rule or check";
    return { ok: false, code: "mandate_pin_missing", detail };
  }
  return {
    ok: true,
    proof: { kind: "mandate-stamp@1", chain_digest: stamp.chain_digest, scope: stamp.scope, kid: stamp.kid, ...stamp.iss !== undefined ? { issuer: stamp.iss } : {} },
    delegated: isRecord21(doc) && doc.id !== doc.root_id
  };
}

// src/runner/trust-file.ts
import { existsSync as existsSync9, readFileSync as readFileSync8 } from "node:fs";
import { resolve as resolve9 } from "node:path";
function readTrustFile(path, ctx) {
  const abs = resolve9(ctx.cwd, path);
  const pinned = ctx.trustFiles?.get(path);
  const text = pinned !== undefined ? pinned : existsSync9(abs) ? readFileSync8(abs, "utf8") : null;
  if (text === null)
    return { ok: false, error: `JWKS file not found: ${abs}${pinned === null ? " at the base ref" : ""}` };
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, error: `Invalid JWKS JSON: ${abs}` };
  }
}

// src/runner/mandate-check.ts
function loadJsonFromPath(path) {
  if (!existsSync10(path))
    return { ok: false, error: `File not found: ${path}` };
  try {
    return { ok: true, data: JSON.parse(readFileSync9(path, "utf8")) };
  } catch {
    return { ok: false, error: `Invalid JSON in ${path}` };
  }
}
async function runMandateVerifyCheck(check, ctx) {
  let doc;
  const proofPath = check.proof_path ?? ctx.mandateProofPath;
  if (proofPath !== undefined) {
    const loaded = loadJsonFromPath(resolve10(ctx.cwd, proofPath));
    if (!loaded.ok) {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: loaded.error,
          diagnostics: [{ code: "mandate_proof_missing", severity: "error", message: loaded.error }]
        }
      };
    }
    doc = loaded.data;
  } else if (check.proof_env !== undefined) {
    const rawEnv = ctx.env[check.proof_env];
    if (rawEnv === undefined || rawEnv.trim().length === 0) {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: `Missing mandate proof in env ${check.proof_env}`,
          diagnostics: [{ code: "mandate_proof_missing", severity: "error", message: `Environment variable ${check.proof_env} is unset` }]
        }
      };
    }
    try {
      doc = JSON.parse(rawEnv);
    } catch {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: `Invalid JSON in env ${check.proof_env}`,
          diagnostics: [{ code: "mandate_verification_failed", severity: "error", message: "Malformed mandate proof JSON" }]
        }
      };
    }
  } else {
    return {
      verdict: "fail",
      evidence: {
        kind: "mandate-verify",
        summary: "No mandate proof configured (supply --mandate-proof, proof_path, or proof_env)",
        diagnostics: [{ code: "mandate_proof_missing", severity: "error", message: "No mandate proof source supplied" }]
      }
    };
  }
  const defaults = ctx.receiptDefaults;
  const refuse = (code, detail) => ({
    verdict: "fail",
    evidence: { kind: "mandate-verify", summary: detail, diagnostics: [{ code, severity: "error", message: detail }] }
  });
  const jwksPath = check.jwks_path ?? defaults?.jwks_path;
  if (jwksPath === undefined) {
    return refuse("mandate_pin_missing", "No trusted key set is pinned: set receipts.jwks_path in the policy, or jwks_path on the rule or check");
  }
  const jwks = readTrustFile(jwksPath, ctx);
  if (!jwks.ok)
    return refuse("mandate_verification_failed", jwks.error);
  const orgId = check.expected_org_id ?? defaults?.expected_org_id;
  const issuer = check.expected_issuer ?? defaults?.expected_issuer;
  const res = await verifyPinnedMandate(doc, { jwks: jwks.data, ...orgId !== undefined ? { orgId } : {}, ...issuer !== undefined ? { issuer } : {} }, {
    ...check.required_scope !== undefined ? { requiredScope: check.required_scope } : {},
    ...check.expected_rp_id !== undefined ? { expectedRpId: check.expected_rp_id } : {},
    ...check.expected_origin !== undefined ? { expectedOrigin: check.expected_origin } : {}
  }, ctx);
  if (!res.ok)
    return refuse(res.code, res.detail);
  const { proof } = res;
  return {
    verdict: "pass",
    mandateProof: proof,
    evidence: {
      kind: "mandate-verify",
      summary: proof.kid !== undefined ? `Verified MandateStamp (kid=${proof.kid})` : `Verified ${proof.kind} (depth=${proof.depth})`,
      details: { ...proof }
    }
  };
}

// src/runner/receipt-check.ts
import { resolve as resolve11 } from "node:path";

// src/core/receipt.ts
var GATES_CONTRACT_V1 = "gates-contract/v1";
var RECEIPT_FILE_MAX_BYTES = 256 * 1024;
var RECEIPT_LISTING_MAX_BYTES = 8 * 1024 * 1024;
var RECEIPT_MAX_RECORDS = 1000;
var ARTIFACT_COPY_MAX_BYTES = 1024 * 1024;
var SHA256_RE3 = /^[0-9a-f]{64}$/;
var VERDICTS = new Set(["PASS", "AMENDED", "BLOCKING", "SKIPPED"]);
var RECEIPT_SCHEMAS = new Set(["gate-receipt@v1", "gate-receipt@v2", "gate-receipt@v3"]);
var MEDIA_KINDS = new Set(["screenshot", "video"]);
var isRecord22 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseGateReceipt(raw, meta) {
  if (!isRecord22(raw) || typeof raw.schema !== "string" || !RECEIPT_SCHEMAS.has(raw.schema)) {
    return { error: "Expected gate-receipt@v1, gate-receipt@v2, or gate-receipt@v3" };
  }
  const source = meta?.source ?? "file";
  if (raw.mandate !== undefined && (raw.schema !== "gate-receipt@v3" || source === "marker")) {
    return { error: "Forged mandate stamp on non-v3 or marker receipt", forgedMandate: true };
  }
  if (typeof raw.gate !== "string" || !GATE_NAME_RE.test(raw.gate) || typeof raw.issue !== "string" || !ISSUE_KEY_RE.test(raw.issue) || typeof raw.verdict !== "string" || !VERDICTS.has(raw.verdict) || typeof raw.actor !== "string" || raw.actor.length === 0 || typeof raw.recorded_at !== "string" || raw.recorded_at.length === 0 || !isRecord22(raw.artifact) || typeof raw.artifact.sha256 !== "string" || !SHA256_RE3.test(raw.artifact.sha256) || !Array.isArray(raw.evidence)) {
    return { error: "Malformed gate-receipt fields" };
  }
  let artifact_copy;
  if (raw.artifact.copy !== undefined) {
    const c = raw.artifact.copy;
    if (!isRecord22(c) || c.encoding !== "gzip+base64" || typeof c.content !== "string" || typeof c.bytes !== "number" || !Number.isSafeInteger(c.bytes) || c.bytes < 0 || c.bytes > ARTIFACT_COPY_MAX_BYTES) {
      return { error: "Malformed artifact.copy" };
    }
    artifact_copy = { encoding: "gzip+base64", content: c.content, bytes: c.bytes };
  }
  const mandate = isRecord22(raw.mandate) ? raw.mandate : undefined;
  const legacy_receipt = {
    issue: raw.issue,
    ...typeof raw.user_impact === "string" && ["U0", "U1", "U2", "U3"].includes(raw.user_impact) ? { user_impact: raw.user_impact } : {},
    ...Array.isArray(raw.rubrics) && raw.rubrics.every((x) => typeof x === "string") ? { rubrics: raw.rubrics } : {}
  };
  return {
    schema: raw.schema,
    gate: raw.gate,
    issue: raw.issue,
    verdict: raw.verdict,
    actor: raw.actor,
    recorded_at: raw.recorded_at,
    created_at: meta?.created_at ?? raw.recorded_at,
    source,
    artifact_sha256: raw.artifact.sha256,
    ...artifact_copy !== undefined ? { artifact_copy } : {},
    evidence: raw.evidence,
    ...typeof raw.authorized === "string" && raw.authorized.length > 0 ? { authorized: raw.authorized } : {},
    ...typeof raw.reason === "string" && raw.reason.length > 0 ? { reason: raw.reason } : {},
    has_doctrine: isRecord22(raw.doctrine),
    ...mandate !== undefined ? { mandate } : {},
    ...typeof meta?.record_sha256 === "string" && SHA256_RE3.test(meta.record_sha256) ? { record_sha256: meta.record_sha256 } : {},
    ...typeof meta?.comment_id === "string" && meta.comment_id.length > 0 ? { comment_id: meta.comment_id } : {},
    legacy_receipt
  };
}
function parseReceiptCollection(raw, opts) {
  if (isRecord22(raw) && raw.contract_version === GATES_CONTRACT_V1 && Array.isArray(raw.receipts) && typeof raw.issue === "string") {
    if (opts?.expectedIssue !== undefined && raw.issue !== opts.expectedIssue) {
      return { error: `Receipt store answered issue "${raw.issue}" instead of requested "${opts.expectedIssue}"` };
    }
    if (raw.receipts.length > RECEIPT_MAX_RECORDS)
      return { error: `Receipt listing exceeds ${RECEIPT_MAX_RECORDS}-record cap` };
    const receipts = [];
    let invalidCount = typeof raw.invalid === "number" && Number.isInteger(raw.invalid) && raw.invalid >= 0 ? raw.invalid : 0;
    for (const item of raw.receipts) {
      if (!isRecord22(item) || item.payload === undefined) {
        invalidCount += 1;
        continue;
      }
      const src = item.source === "marker" ? "marker" : "store";
      const parsed = parseGateReceipt(item.payload, {
        source: src,
        ...typeof item.created_at === "string" ? { created_at: item.created_at } : {},
        ...typeof item.record_sha256 === "string" || item.record_sha256 === null ? { record_sha256: item.record_sha256 } : {},
        ...typeof item.comment_id === "string" ? { comment_id: item.comment_id } : {}
      });
      if ("error" in parsed)
        invalidCount += 1;
      else
        receipts.push(parsed);
    }
    return { receipts, invalidCount, issue: raw.issue };
  }
  if (opts?.requireContractEnvelope)
    return { error: `Expected ${GATES_CONTRACT_V1} receipt listing envelope` };
  const items = Array.isArray(raw) ? raw : [raw];
  if (items.length > RECEIPT_MAX_RECORDS)
    return { error: `Receipt file exceeds ${RECEIPT_MAX_RECORDS}-record cap` };
  const receipts = [];
  let invalidCount = 0;
  for (const item of items) {
    const target = isRecord22(item) && isRecord22(item.payload) ? item.payload : item;
    const src = isRecord22(item) && item.source === "marker" ? "marker" : isRecord22(item) && typeof item.source === "string" && item.source.length > 0 && item.source !== "file" ? "store" : "file";
    const parsed = parseGateReceipt(target, {
      source: src,
      ...isRecord22(item) && typeof item.created_at === "string" ? { created_at: item.created_at } : {},
      ...isRecord22(item) && (typeof item.record_sha256 === "string" || item.record_sha256 === null) ? { record_sha256: item.record_sha256 } : {},
      ...isRecord22(item) && typeof item.comment_id === "string" ? { comment_id: item.comment_id } : {}
    });
    if ("error" in parsed)
      invalidCount += 1;
    else
      receipts.push(parsed);
  }
  if (receipts.length === 0 && invalidCount > 0)
    return { error: "No valid gate-receipt@v1/v2/v3 records found" };
  return { receipts, invalidCount };
}
function selectLatestReceipt(receipts, issue, gate) {
  let latest;
  for (const r of receipts) {
    if (r.issue !== issue || r.gate !== gate)
      continue;
    if (latest === undefined || r.created_at >= latest.created_at)
      latest = r;
  }
  return latest;
}
async function verifyReceiptEvidenceDigests(receipt) {
  for (let i = 0;i < receipt.evidence.length; i++) {
    const item = receipt.evidence[i];
    if (receipt.schema === "gate-receipt@v1") {
      if (typeof item !== "string")
        return { ok: false, detail: `evidence[${i}] must be a string in gate-receipt@v1` };
      continue;
    }
    if (!isRecord22(item) || typeof item.kind !== "string")
      return { ok: false, detail: `evidence[${i}] is malformed` };
    if (MEDIA_KINDS.has(item.kind)) {
      if (typeof item.asset_url !== "string" || !item.asset_url.startsWith("https://") || typeof item.sha256 !== "string" || !SHA256_RE3.test(item.sha256) || typeof item.bytes !== "number" || !Number.isSafeInteger(item.bytes) || item.bytes < 0) {
        return { ok: false, detail: `evidence[${i}] (${item.kind}) has invalid media fields` };
      }
      continue;
    }
    if (item.kind === "review-report") {
      if (!isRecord22(item.report) || item.report.verdict !== undefined || typeof item.sha256 !== "string" || !SHA256_RE3.test(item.sha256)) {
        return { ok: false, detail: `evidence[${i}] (review-report) has invalid digest or report` };
      }
      continue;
    }
    if (typeof item.content !== "string" || typeof item.sha256 !== "string" || !SHA256_RE3.test(item.sha256)) {
      return { ok: false, detail: `evidence[${i}] (${item.kind}) missing content or sha256` };
    }
    if (await sha256Hex(item.content) !== item.sha256) {
      return { ok: false, detail: `evidence[${i}] (${item.kind}) digest mismatch` };
    }
  }
  return { ok: true };
}
async function evaluateStoredReceipt(collection, opts) {
  const latest = selectLatestReceipt(collection.receipts, opts.issue, opts.gate);
  if (latest === undefined) {
    return { ok: false, code: "receipt_missing", summary: `Missing stored receipt for ${opts.gate} on ${opts.issue}`, detail: `No valid gate receipt found for (${opts.issue}, ${opts.gate})` };
  }
  const digests = await verifyReceiptEvidenceDigests(latest);
  if (!digests.ok) {
    return { ok: false, code: "receipt_tampered", summary: `Receipt ${opts.gate} on ${opts.issue} failed digest verification`, detail: digests.detail, receipt: latest };
  }
  const stamped = latest.schema === "gate-receipt@v3" && latest.mandate !== undefined && latest.source !== "marker";
  const mandateProof = stamped && typeof latest.mandate?.chain_digest === "string" && typeof latest.mandate?.scope === "string" ? { kind: "mandate-stamp@1", chain_digest: latest.mandate.chain_digest, scope: latest.mandate.scope } : undefined;
  const human = isHumanGrant(latest.authorized);
  if (latest.verdict === "BLOCKING") {
    return { ok: false, code: "receipt_verdict_failed", summary: `Latest ${opts.gate} receipt on ${opts.issue} is BLOCKING`, detail: `Receipt verdict is BLOCKING (actor=${latest.actor})`, receipt: latest };
  }
  if (latest.verdict === "SKIPPED") {
    if (opts.allowSkipped === false) {
      return { ok: false, code: "receipt_verdict_failed", summary: `SKIPPED receipt disallowed for ${opts.gate} on ${opts.issue}`, detail: "Policy sets allow_skipped: false", receipt: latest };
    }
    const granted = stamped || latest.authorized !== undefined || latest.schema === "gate-receipt@v1" && latest.has_doctrine;
    if (!granted) {
      return { ok: false, code: "receipt_verdict_failed", summary: `Unauthorized SKIPPED receipt for ${opts.gate} on ${opts.issue}`, detail: "SKIPPED receipt carries no authorization grant or server-stamped mandate", receipt: latest };
    }
    if (opts.requireHumanGrant === true && !human && !stamped) {
      return { ok: false, code: "receipt_verdict_failed", summary: `Human grant required for ${opts.gate} on ${opts.issue}`, detail: "SKIPPED receipt carries only a non-human doctrine/repo grant", receipt: latest };
    }
    const waiverReason = latest.reason ?? (stamped ? `Server-stamped mandate (${mandateProof?.scope ?? "mandate"})` : `Authorized skip (${latest.authorized ?? "doctrine"})`);
    return {
      ok: true,
      verdict: "waived",
      receipt: latest,
      waiverReason,
      summary: `Verified SKIPPED receipt for ${opts.gate} on ${opts.issue} (${latest.schema})`,
      ...mandateProof !== undefined ? { mandateProof } : {}
    };
  }
  if (opts.requireHumanGrant === true && !human && !stamped) {
    return { ok: false, code: "receipt_verdict_failed", summary: `Human grant required for ${opts.gate} on ${opts.issue}`, detail: "Receipt verdict passed without an explicit human authorization grant", receipt: latest };
  }
  return {
    ok: true,
    verdict: "pass",
    receipt: latest,
    summary: `Verified ${latest.verdict} receipt for ${opts.gate} on ${opts.issue} (${latest.schema}, artifact=${latest.artifact_sha256.slice(0, 12)})`,
    ...mandateProof !== undefined ? { mandateProof } : {}
  };
}

// src/runner/receipt-io.ts
import { existsSync as existsSync11, readdirSync as readdirSync7, readFileSync as readFileSync10, statSync as statSync6 } from "node:fs";
import { join as join10 } from "node:path";
import { gunzipSync } from "node:zlib";
var DEFAULT_STORE_TIMEOUT_MS = 20000;
var EVENT_FILE_MAX_BYTES = 256 * 1024;
var REFUSAL_BODY_MAX_BYTES = 64 * 1024;
var isRecord23 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function isLoopbackHost2(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}
function buildReceiptsEndpoint(rawStoreUrl, issue, allowInsecureHttp) {
  let parsed;
  try {
    parsed = new URL(rawStoreUrl);
  } catch {
    return { error: "Malformed receipt store URL" };
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return { error: "Receipt store URL must not embed credentials" };
  }
  const allowed = parsed.protocol === "https:" || parsed.protocol === "http:" && (allowInsecureHttp || isLoopbackHost2(parsed.hostname));
  if (!allowed) {
    return { error: `Refusing insecure receipt store protocol "${parsed.protocol}" (use https:// or loopback)` };
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  parsed.pathname = cleanPath.endsWith("/v1/gates/receipts") ? cleanPath : `${cleanPath}/v1/gates/receipts`;
  parsed.search = `?issue=${encodeURIComponent(issue)}`;
  return parsed.toString();
}
function extractIssueFromGithubEvent(eventPath) {
  if (eventPath === undefined || eventPath.length === 0 || !existsSync11(eventPath))
    return null;
  try {
    const st = statSync6(eventPath);
    if (!st.isFile() || st.size > EVENT_FILE_MAX_BYTES)
      return null;
    const raw = JSON.parse(readFileSync10(eventPath, "utf8"));
    if (!isRecord23(raw) || !isRecord23(raw.pull_request))
      return null;
    const pr = raw.pull_request;
    const ref = isRecord23(pr.head) && typeof pr.head.ref === "string" ? pr.head.ref : undefined;
    const title = typeof pr.title === "string" ? pr.title : undefined;
    return extractIssueKeyFromText(ref, title).key;
  } catch {
    return null;
  }
}
function loadLocalReceipts(absPath, cache) {
  const key = `file:${absPath}`;
  const cached = cache.get(key);
  if (cached !== undefined)
    return cached;
  const put = (entry) => {
    cache.set(key, entry);
    return entry;
  };
  if (!existsSync11(absPath)) {
    return put({ ok: false, code: "receipt_source_missing", detail: `Receipt path not found: ${absPath}` });
  }
  const st = statSync6(absPath);
  const files = st.isDirectory() ? readdirSync7(absPath).filter((f) => f.endsWith(".json")).sort().map((f) => join10(absPath, f)) : st.isFile() ? [absPath] : [];
  if (files.length === 0) {
    return put({ ok: false, code: "receipt_missing", detail: `No JSON receipt files found at ${absPath}` });
  }
  if (files.length > RECEIPT_MAX_RECORDS) {
    return put({ ok: false, code: "receipt_tampered", detail: `Receipt directory exceeds ${RECEIPT_MAX_RECORDS}-file cap` });
  }
  const all = [];
  let invalidCount = 0;
  for (const file of files) {
    const fst = statSync6(file);
    if (fst.size > RECEIPT_FILE_MAX_BYTES) {
      return put({ ok: false, code: "receipt_tampered", detail: `Receipt file exceeds ${RECEIPT_FILE_MAX_BYTES}-byte cap: ${file}` });
    }
    let parsedJson;
    try {
      parsedJson = JSON.parse(readFileSync10(file, "utf8"));
    } catch {
      return put({ ok: false, code: "receipt_tampered", detail: `Invalid JSON in receipt file: ${file}` });
    }
    const parsed = parseReceiptCollection(parsedJson);
    if ("error" in parsed) {
      if (files.length === 1)
        return put({ ok: false, code: "receipt_tampered", detail: parsed.error });
      invalidCount += 1;
      continue;
    }
    all.push(...parsed.receipts);
    invalidCount += parsed.invalidCount;
    if (all.length > RECEIPT_MAX_RECORDS) {
      return put({ ok: false, code: "receipt_tampered", detail: `Receipt directory exceeds ${RECEIPT_MAX_RECORDS}-record cap` });
    }
  }
  return put({ ok: true, collection: { receipts: all, invalidCount } });
}
function refusedRead(status, body) {
  let errCode = `http_${status}`;
  if (new TextEncoder().encode(body).byteLength <= REFUSAL_BODY_MAX_BYTES) {
    try {
      const data = JSON.parse(body);
      if (isRecord23(data) && typeof data.code === "string" && data.code.length > 0)
        errCode = data.code;
    } catch {}
  }
  return { ok: false, detail: `Receipt store refused read (HTTP ${status}, ${errCode})` };
}
function readReceiptStore(endpoint, token, timeoutMs) {
  const exchange = HeraHttp.requestBytes({
    url: endpoint,
    headers: { authorization: `Bearer ${token}`, accept: "application/json, application/problem+json" },
    redirect: "refuse",
    timeoutMs,
    maxBytes: RECEIPT_LISTING_MAX_BYTES
  }).pipe(map4((res) => {
    if (res.status !== 200)
      return refusedRead(res.status, new TextDecoder().decode(res.bytes));
    if (res.byteLength === 0)
      return { ok: false, detail: "Receipt store returned malformed JSON" };
    try {
      return { ok: true, data: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(res.bytes)) };
    } catch {
      return { ok: false, detail: "Receipt store returned malformed JSON" };
    }
  }), catch_2((error) => {
    const { status } = error;
    if (error._tag === "HeraHttpError" && error.reason === "RedirectRefused") {
      return succeed5({ ok: false, detail: `Refusing HTTP ${status} redirect on authenticated receipt store request` });
    }
    if (status !== undefined && status !== 200)
      return succeed5(refusedRead(status, error.body ?? ""));
    if (error._tag === "HeraHttpError" && error.reason === "PayloadTooLarge") {
      return succeed5({ ok: false, detail: `Receipt store response exceeded ${RECEIPT_LISTING_MAX_BYTES}-byte cap` });
    }
    const timedOut = error._tag === "HeraHttpError" && error.reason === "Timeout";
    const cause = error._tag === "HeraHttpError" ? error.cause : undefined;
    const name = timedOut ? "TimeoutError" : cause instanceof Error ? cause.name : "NetworkError";
    return succeed5({ ok: false, detail: `Receipt store request failed (${name})` });
  }));
  return runPromise2(exchange).catch((err) => ({
    ok: false,
    detail: `Receipt store request failed (${err instanceof Error ? err.name : "NetworkError"})`
  }));
}
async function loadRemoteReceipts(storeUrl, issue, check, ctx, cache) {
  const allowInsecure = check.allow_insecure_http ?? ctx.receiptDefaults?.allow_insecure_http ?? false;
  const endpoint = buildReceiptsEndpoint(storeUrl, issue, allowInsecure);
  if (typeof endpoint !== "string")
    return { ok: false, code: "http_url_invalid", detail: endpoint.error };
  const tokenEnv = check.token_env ?? ctx.receiptDefaults?.token_env;
  const key = `http:${endpoint}|${tokenEnv ?? ""}`;
  const cached = cache.get(key);
  if (cached !== undefined)
    return cached;
  const put = (entry) => {
    cache.set(key, entry);
    return entry;
  };
  const token = tokenEnv !== undefined ? ctx.env[tokenEnv]?.trim() : ctx.env.GATES_RECEIPT_TOKEN?.trim() || ctx.env.ERIS_YAKS_TOKEN?.trim();
  if (token === undefined || token.length === 0) {
    return put({
      ok: false,
      code: "receipt_store_failed",
      detail: tokenEnv !== undefined ? `Missing bearer token in env ${tokenEnv}` : "Missing receipt store bearer token (set GATES_RECEIPT_TOKEN or ERIS_YAKS_TOKEN)"
    });
  }
  const body = await readReceiptStore(endpoint, token, check.timeout_ms ?? DEFAULT_STORE_TIMEOUT_MS);
  if (!body.ok)
    return put({ ok: false, code: "receipt_store_failed", detail: body.detail });
  const parsed = parseReceiptCollection(body.data, { expectedIssue: issue, requireContractEnvelope: true });
  if ("error" in parsed)
    return put({ ok: false, code: "receipt_store_failed", detail: parsed.error });
  return put({ ok: true, collection: parsed });
}
async function verifyArtifactCopy(receipt) {
  const copy = receipt.artifact_copy;
  if (copy === undefined)
    return null;
  if (copy.content.length > ARTIFACT_COPY_MAX_BYTES * 2)
    return "artifact.copy payload exceeds size bound";
  try {
    const decoded = gunzipSync(Buffer.from(copy.content, "base64"), { maxOutputLength: ARTIFACT_COPY_MAX_BYTES + 1 });
    if (decoded.byteLength !== copy.bytes || decoded.byteLength > ARTIFACT_COPY_MAX_BYTES) {
      return "artifact.copy decoded length mismatch";
    }
    if (await sha256Hex(decoded) !== receipt.artifact_sha256)
      return "artifact.copy sha256 mismatch";
    return null;
  } catch {
    return "artifact.copy failed bounded gzip verification";
  }
}

// src/runner/receipt-check.ts
function fail9(code, summary, message = summary, details) {
  return {
    verdict: "fail",
    evidence: {
      kind: "inline",
      summary,
      ...details !== undefined ? { details } : {},
      diagnostics: [{ code, severity: "error", message }]
    }
  };
}
function resolveIssueKey(check, ctx) {
  const explicit = check.issue ?? ctx.issue ?? ctx.receiptDefaults?.issue;
  if (explicit !== undefined)
    return ISSUE_KEY_RE.test(explicit) ? explicit : null;
  const fromEvent = extractIssueFromGithubEvent(ctx.env.GITHUB_EVENT_PATH);
  if (fromEvent !== null)
    return fromEvent;
  return extractIssueKeyFromText(ctx.branch).key;
}
function resolveSource(check, ctx) {
  if (check.receipt_path !== undefined && check.store_url !== undefined) {
    return { code: "receipt_source_missing", error: "Check cannot specify both receipt_path and store_url" };
  }
  if (check.receipt_path !== undefined)
    return { kind: "file", path: resolve11(ctx.cwd, check.receipt_path) };
  if (check.store_url !== undefined)
    return { kind: "http", storeUrl: check.store_url };
  if (ctx.receiptsPath !== undefined && ctx.receiptStoreUrl !== undefined) {
    return { code: "receipt_source_missing", error: "Cannot specify both --receipts and --receipt-store" };
  }
  if (ctx.receiptsPath !== undefined)
    return { kind: "file", path: resolve11(ctx.cwd, ctx.receiptsPath) };
  if (ctx.receiptStoreUrl !== undefined)
    return { kind: "http", storeUrl: ctx.receiptStoreUrl };
  if (ctx.receiptDefaults?.path !== undefined)
    return { kind: "file", path: resolve11(ctx.cwd, ctx.receiptDefaults.path) };
  if (ctx.receiptDefaults?.store_url !== undefined)
    return { kind: "http", storeUrl: ctx.receiptDefaults.store_url };
  const envUrl = ctx.env.GATES_RECEIPT_STORE_URL?.trim();
  if (envUrl !== undefined && envUrl.length > 0)
    return { kind: "http", storeUrl: envUrl };
  return {
    code: "receipt_source_missing",
    error: "No receipt source configured (supply --receipts, --receipt-store, policy receipts config, or GATES_RECEIPT_STORE_URL)"
  };
}
async function runReceiptVerifyCheck(check, ctx) {
  const issue = resolveIssueKey(check, ctx);
  if (issue === null) {
    return fail9("receipt_issue_missing", `Could not resolve an issue key for receipt:${check.gate}`, "Supply --issue, policy issue, PR branch/title key, or git branch key", { gate: check.gate });
  }
  const source = resolveSource(check, ctx);
  if ("error" in source)
    return fail9(source.code, source.error, source.error, { gate: check.gate, issue });
  const cache = ctx.receiptCache ?? new Map;
  const loaded = source.kind === "file" ? loadLocalReceipts(source.path, cache) : await loadRemoteReceipts(source.storeUrl, issue, check, ctx, cache);
  if (!loaded.ok)
    return fail9(loaded.code, loaded.detail, loaded.detail, { gate: check.gate, issue });
  const outcome = await evaluateStoredReceipt(loaded.collection, {
    gate: check.gate,
    issue,
    ...check.allow_skipped !== undefined ? { allowSkipped: check.allow_skipped } : {},
    ...check.require_human_grant !== undefined ? { requireHumanGrant: check.require_human_grant } : {}
  });
  if (!outcome.ok)
    return fail9(outcome.code, outcome.summary, outcome.detail, { gate: check.gate, issue });
  const copyErr = await verifyArtifactCopy(outcome.receipt);
  if (copyErr !== null) {
    return fail9("receipt_tampered", `Receipt ${check.gate} on ${issue} failed artifact copy verification`, copyErr, {
      gate: check.gate,
      issue
    });
  }
  let mandateProof = outcome.mandateProof;
  const jwksPath = check.jwks_path ?? ctx.receiptDefaults?.jwks_path;
  if (jwksPath !== undefined && outcome.receipt.mandate !== undefined) {
    const jwks = readTrustFile(jwksPath, ctx);
    if (!jwks.ok)
      return fail9("mandate_verification_failed", jwks.error, jwks.error, { gate: check.gate, issue });
    const expectedOrgId = check.expected_org_id ?? ctx.receiptDefaults?.expected_org_id;
    const expectedIssuer = check.expected_issuer ?? ctx.receiptDefaults?.expected_issuer;
    const stampCheck = await verifyMandateStamp(outcome.receipt.mandate, jwks.data, {
      ...expectedOrgId !== undefined ? { expectedOrgId } : {},
      ...expectedIssuer !== undefined ? { expectedIssuer } : {}
    });
    if (!stampCheck.verified) {
      return fail9("mandate_verification_failed", `Receipt MandateStamp rejected (${stampCheck.reason})`, `Stamp verification failed: ${stampCheck.reason}`, { gate: check.gate, issue });
    }
    mandateProof = {
      kind: "mandate-stamp@1",
      chain_digest: stampCheck.chain_digest,
      scope: stampCheck.scope,
      kid: stampCheck.kid,
      ...stampCheck.iss !== undefined ? { issuer: stampCheck.iss } : {}
    };
  }
  return {
    verdict: outcome.verdict,
    evidence: {
      kind: "inline",
      summary: outcome.summary,
      details: {
        gate: outcome.receipt.gate,
        issue: outcome.receipt.issue,
        schema: outcome.receipt.schema,
        receipt_verdict: outcome.receipt.verdict,
        source: outcome.receipt.source,
        actor: outcome.receipt.actor,
        artifact_sha256: outcome.receipt.artifact_sha256,
        ...outcome.receipt.record_sha256 !== undefined ? { record_sha256: outcome.receipt.record_sha256 } : {},
        ...outcome.receipt.comment_id !== undefined ? { comment_id: outcome.receipt.comment_id } : {}
      }
    },
    legacyReceipt: outcome.receipt.legacy_receipt,
    ...mandateProof !== undefined ? { mandateProof } : {},
    ...outcome.receipt.mandate !== undefined ? { mandateStamp: outcome.receipt.mandate } : {},
    ...outcome.waiverReason !== undefined ? { waiverReason: outcome.waiverReason } : {}
  };
}

// src/runner/waiver-proof.ts
import { existsSync as existsSync12, readFileSync as readFileSync11 } from "node:fs";
import { resolve as resolve12 } from "node:path";
var isRecord24 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function workRefs(ctx) {
  const pull = /^refs\/pull\/([1-9][0-9]*)\//.exec(ctx.env.GITHUB_REF ?? "")?.[1];
  const repo = ctx.env.GITHUB_REPOSITORY;
  return [
    ...pull !== undefined && repo !== undefined && repo.length > 0 ? [`github:${repo}/pull/${pull}`] : [],
    ...ctx.issue !== undefined && !ctx.issue.startsWith("PR-") ? [`linear:${ctx.issue}`] : []
  ];
}
function names(signedScope, requiredScope) {
  const signed = parseMandateScope(signedScope);
  const required = parseMandateScope(requiredScope);
  if (signed === null || required === null || signed.verb !== required.verb)
    return false;
  return [...required.params].every(([key, value]) => signed.params.get(key) === value) && mandateScopeCovers(signedScope, requiredScope);
}
function readWaiverProof(path, ctx) {
  const abs = resolve12(ctx.cwd, path);
  if (!existsSync12(abs))
    return;
  try {
    return JSON.parse(readFileSync11(abs, "utf8"));
  } catch {
    return;
  }
}
function baseKeys(ctx) {
  const path = ctx.receiptDefaults?.jwks_path;
  const text = path !== undefined ? ctx.trustFiles?.get(path) : undefined;
  if (text === undefined || text === null)
    return;
  try {
    const doc = JSON.parse(text);
    return isRecord24(doc) && Array.isArray(doc.keys) ? { keys: doc.keys } : undefined;
  } catch {
    return;
  }
}
async function verifyWaiverProof(doc, requirement, ctx) {
  const jwks = baseKeys(ctx);
  if (jwks === undefined)
    return;
  const { expected_org_id: orgId, expected_issuer: issuer } = ctx.receiptDefaults ?? {};
  const pins = { jwks, ...orgId !== undefined ? { orgId } : {}, ...issuer !== undefined ? { issuer } : {} };
  for (const workRef of workRefs(ctx)) {
    const requiredScope = `${requirement.act}&work_ref=${workRef}`;
    const res = await verifyPinnedMandate(doc, pins, { requiredScope }, ctx);
    if (res.ok && names(res.proof.scope, requiredScope) && !(requirement.undelegated && res.delegated))
      return res.proof;
  }
  return;
}

// src/runner/monotone-check.ts
var MONOTONE_CHECK_ID = "policy/monotone";
var MONOTONE_PACK = "policy-monotone@2";
var WIDEN_RECEIPT_GATE = "surface-widen";
var WIDEN = { act: "mandate:surface:widen?surface=gates-policy", undelegated: false };
async function runMonotoneCheck(deltas, waiverProofPath, ctx) {
  const line = (d) => `${d.subject} ${d.field}: ${d.detail}`;
  const wider = deltas.filter((d) => d.verdict === "wider");
  const details = { wider: wider.map(line), tighter: deltas.filter((d) => d.verdict === "tighter").map(line) };
  if (wider.length === 0) {
    return { verdict: "pass", evidence: { kind: "inline", summary: `Policy tightened in ${deltas.length} dimension(s)`, details } };
  }
  const evidence = {
    kind: "inline",
    summary: `This change widens the policy in ${wider.length} dimension(s)`,
    details,
    diagnostics: wider.map((d) => ({ code: "policy_widened", severity: "error", message: line(d) }))
  };
  let proof = waiverProofPath !== undefined ? await verifyWaiverProof(readWaiverProof(waiverProofPath, ctx), WIDEN, ctx) : undefined;
  if (proof === undefined) {
    const receipt = await runReceiptVerifyCheck({ id: MONOTONE_CHECK_ID, kind: "receipt-verify", gate: WIDEN_RECEIPT_GATE, allow_skipped: false }, ctx);
    if (receipt.verdict === "pass")
      proof = await verifyWaiverProof(receipt.mandateStamp, WIDEN, ctx);
  }
  if (proof === undefined)
    return { verdict: "fail", evidence };
  return { verdict: "waived", evidence, mandateProof: proof, waiverReason: `Widening approved by verified Mandate (${proof.scope})` };
}

// src/runner/preflight.ts
import { resolve as resolve13 } from "node:path";

// src/core/attestation-trust.ts
var isRecord25 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isText = (v) => typeof v === "string" && v.length > 0;
var SHAPES = {
  issuer: ["iss", "jwks", "jwks_url"],
  oidc: ["iss", "jwks", "workflows"],
  mandate: ["repository", "enrolledRootKeys", "adminRootKeys", "expectedRpId", "expectedOrigin"]
};
function parseAttestationTrust(raw) {
  const refuse = (detail) => {
    throw new GatesError("trust_invalid", `attestation_trust ${detail}`);
  };
  if (!isRecord25(raw))
    return refuse("must be a JSON object");
  const { org_id, revoked = [], ...parts } = raw;
  for (const [name, part] of Object.entries(parts)) {
    const keys = Object.hasOwn(SHAPES, name) ? SHAPES[name] : refuse(`has an unknown key ${JSON.stringify(name)}`);
    if (!isRecord25(part) || Object.keys(part).some((key) => !keys.includes(key)))
      refuse(`.${name} may hold only ${keys.join(", ")}`);
  }
  if (org_id !== undefined && !isText(org_id))
    refuse(".org_id must be a string");
  if (!Array.isArray(revoked) || !revoked.every(isText))
    refuse(".revoked must be a list of strings");
  const { issuer, oidc, mandate } = parts;
  if (issuer !== undefined && !isText(issuer.iss))
    refuse(".issuer needs iss and jwks");
  if (issuer !== undefined && issuer.jwks_url !== undefined && (!isText(issuer.jwks_url) || issuer.jwks !== undefined)) {
    refuse(".issuer takes jwks or jwks_url, not both");
  }
  if (oidc !== undefined) {
    const pinned = (w) => isRecord25(w) && isText(w.repository) && isText(w.job_workflow_ref);
    if (!isText(oidc.iss) || !Array.isArray(oidc.workflows) || !oidc.workflows.every(pinned))
      refuse(".oidc needs iss, jwks and pinned workflows");
  }
  if (mandate !== undefined && (!isText(mandate.repository) || !Array.isArray(mandate.enrolledRootKeys))) {
    refuse(".mandate needs repository and enrolledRootKeys");
  }
  return {
    trust: { ...parts, ...org_id !== undefined ? { org_id } : {} },
    revoked: new Set(revoked)
  };
}

// src/core/audit-seed.ts
var RUN_NUMBER_RE = /^[1-9][0-9]{0,19}$/;
function auditSeedFromEnv(env) {
  const { GITHUB_RUN_ID: run = "", GITHUB_RUN_ATTEMPT: attempt = "", GATES_AUDIT_SEED: secret = "" } = env;
  if (!RUN_NUMBER_RE.test(run) || !RUN_NUMBER_RE.test(attempt))
    return null;
  return { material: canonicalJson([run, attempt, secret]), attempt: Number(attempt) };
}
async function sampledForAudit(seed, rate, subject) {
  if (rate <= 0)
    return false;
  if (rate >= 1 || seed.attempt > 1)
    return true;
  const key = await crypto.subtle.importKey("raw", utf8Encode(seed.material), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const message = utf8Encode(canonicalJson([subject.check_id, subject.inputs_sha, subject.subject_sha]));
  const mac = new DataView(await crypto.subtle.sign("HMAC", key, message));
  return mac.getUint32(0) / 2 ** 32 < rate;
}

// src/core/policy-attestation.ts
var TIER1_SURFACES = ["auth", "secrets", "migrations", "signing", "billing"];
var KEYS = new Set(["min_tier", "max_age_seconds", "sample_rerun_rate", "no_skip"]);
var TIERS = ["tier-a", "tier-b", "tier-c"];
var isRecord26 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseAcceptAttestation(raw, ctx) {
  const refuse = (detail) => {
    throw new GatesError("policy_invalid", `${ctx}.accept_attestation${detail}`);
  };
  if (!isRecord26(raw))
    return refuse(" must be an object");
  const unknown = Object.keys(raw).find((key) => !KEYS.has(key));
  if (unknown !== undefined)
    refuse(` has an unknown key ${JSON.stringify(unknown)}`);
  const { min_tier = "tier-b", max_age_seconds, sample_rerun_rate = 0, no_skip = false } = raw;
  if (!TIERS.includes(min_tier))
    refuse(".min_tier must be tier-a, tier-b or tier-c");
  if (max_age_seconds !== undefined && (!Number.isSafeInteger(max_age_seconds) || max_age_seconds <= 0)) {
    refuse(".max_age_seconds must be a positive integer");
  }
  if (typeof sample_rerun_rate !== "number" || !(sample_rerun_rate >= 0 && sample_rerun_rate <= 1)) {
    refuse(".sample_rerun_rate must be a number from 0 to 1");
  }
  if (typeof no_skip !== "boolean")
    refuse(".no_skip must be a boolean");
  return {
    min_tier,
    ...max_age_seconds !== undefined ? { max_age_seconds } : {},
    sample_rerun_rate,
    no_skip
  };
}
function mergeAcceptance(a, b) {
  if (a === undefined || b === undefined)
    return;
  const ages = [a.max_age_seconds, b.max_age_seconds].filter((n) => n !== undefined);
  return {
    min_tier: TIERS[Math.min(TIERS.indexOf(a.min_tier), TIERS.indexOf(b.min_tier))],
    ...ages.length > 0 ? { max_age_seconds: Math.min(...ages) } : {},
    sample_rerun_rate: Math.max(a.sample_rerun_rate, b.sample_rerun_rate),
    no_skip: a.no_skip || b.no_skip
  };
}
function orderAcceptance(base, head) {
  const skips = (a) => a !== undefined && !a.no_skip;
  if (!skips(head))
    return skips(base) ? "tighter" : "same";
  if (!skips(base))
    return "wider";
  const moves = [
    TIERS.indexOf(head.min_tier) - TIERS.indexOf(base.min_tier),
    (head.max_age_seconds ?? Infinity) === (base.max_age_seconds ?? Infinity) ? 0 : (head.max_age_seconds ?? Infinity) > (base.max_age_seconds ?? Infinity) ? 1 : -1,
    base.sample_rerun_rate - head.sample_rerun_rate
  ];
  if (moves.some((m) => m > 0))
    return "wider";
  return moves.some((m) => m < 0) ? "tighter" : "same";
}
function acceptanceByName(rule) {
  const out = new Map;
  for (const req of rule.require) {
    if (req.kind !== "pack" && req.kind !== "check")
      continue;
    const name = req.kind === "pack" ? req.pack : req.check;
    out.set(name, out.has(name) ? mergeAcceptance(out.get(name), req.accept_attestation) : req.accept_attestation);
  }
  return out;
}

// src/runner/attest-records.ts
import { readdirSync as readdirSync8, readFileSync as readFileSync12, statSync as statSync7 } from "node:fs";
import { join as join11 } from "node:path";
var MAX_FILES = 500;
var MAX_FILE_BYTES = 16 * 1024 * 1024;
var MAX_RECORDS = 5000;
var MAX_DEPTH2 = 4;
function loadAttestationRecords(path) {
  const records = [];
  const warnings = [];
  let files = 0;
  const visit = (at, depth) => {
    try {
      const stat = statSync7(at);
      if (stat.isDirectory()) {
        if (depth < MAX_DEPTH2)
          for (const name of readdirSync8(at).sort())
            visit(join11(at, name), depth + 1);
        return;
      }
      if (depth > 0 && !at.endsWith(".json"))
        return;
      if (!stat.isFile() || stat.size > MAX_FILE_BYTES || (files += 1) > MAX_FILES) {
        warnings.push(`attestations: skipped ${JSON.stringify(at)} (not a file, or over the size or count limit)`);
        return;
      }
      const doc = JSON.parse(readFileSync12(at, "utf8"));
      const bundle = doc?.schema === GATE_ATTESTATION_BUNDLE_V3_SCHEMA && Array.isArray(doc.attestations);
      for (const record of bundle ? doc.attestations : [doc]) {
        if (records.length < MAX_RECORDS)
          records.push(record);
      }
    } catch {
      warnings.push(`attestations: could not read ${JSON.stringify(at)}`);
    }
  };
  visit(path, 0);
  return { records, warnings };
}

// src/runner/hosted-preflight.ts
function currentRepository(cwd, env) {
  let name = env.GITHUB_REPOSITORY;
  if (!name) {
    const res = runCommand(["git", "remote", "get-url", "origin"], { cwd, env, timeoutMs: 1e4 });
    name = res.status === 0 ? /^(?:[a-z+]+:\/\/[^/]+\/|[^/:]+:)([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(res.stdout.trim())?.[1] : undefined;
  }
  return name !== undefined && /^[\w.-]+\/[\w.-]+$/.test(name) ? name.toLowerCase() : null;
}
async function resolveIssuerKeys(pinned, timeoutMs) {
  const { issuer } = pinned.trust;
  if (issuer?.jwks_url === undefined)
    return pinned;
  const reply = await fetchJwks(issuer.jwks_url, timeoutMs);
  if (!reply.ok)
    return `issuer key set not read (${reply.detail})`;
  return { ...pinned, trust: { ...pinned.trust, issuer: { ...issuer, jwks: reply.value } } };
}
async function consultHostedCache(hosted, pinned, targets) {
  const answers = new Map;
  const warnings = [];
  const unavailable = (detail) => {
    const message = `attestation_cache_unavailable: ${detail}`;
    if (hosted.requireCache)
      throw new GatesError("attestation_cache_unavailable", `${message}; --require-cache is set`);
    warnings.push(`${message}; running the ${targets.length} check(s) it was asked about`);
  };
  if (targets.length === 0)
    return { answers, trust: pinned, warnings };
  let trust = pinned;
  const resolved = await resolveIssuerKeys(pinned, hosted.timeoutMs);
  if (typeof resolved === "string")
    unavailable(resolved);
  else
    trust = resolved;
  const reply = await lookupAttestations(hosted, targets);
  if (!reply.ok)
    unavailable(`hosted lookup failed (${reply.detail})`);
  else if (reply.value.some((r) => r.status === "miss" && r.reason === "usage_capped"))
    unavailable("hosted lookup is at its usage cap");
  else {
    for (const [i, result] of reply.value.entries()) {
      answers.set(targets[i].check_id, result.status === "hit" ? { record: result.attestation } : { miss: result.reason });
    }
  }
  return { answers, trust, warnings };
}

// src/runner/preflight.ts
var REASONS = [
  "verdict_not_pass",
  "sampled_audit",
  "signer_revoked",
  "tier_too_low",
  "expired",
  "env_digest_mismatch",
  "inputs_sha_mismatch",
  "signer_untrusted",
  "signature_invalid",
  "attestation_tampered",
  "attestation_invalid",
  "check_mismatch",
  "not_attested",
  "no_skip_policy",
  "trust_unpinned",
  "dirty_tree",
  "inputs_unresolved"
];
var CHANGED_PATHS_MAX = 10;
var describeSkip = (skip) => `SKIP (attested ${skip.verified_tier.split(":")[0]}) from ${skip.attested_from} record ${skip.attestation_sha}`;
var describeMiss = (missed) => `RUN (${missed.reason}${missed.changed_paths !== undefined ? `: ${missed.changed_paths.join(", ")}` : ""})`;
var miss = (reason, extra = {}) => ({ action: "run", reason, ...extra });
function loadTrust(resolved, baseRef) {
  const path = resolved.policy?.attestation_trust;
  const trustFiles = resolved.judging?.trustFiles;
  if (!baseRef || trustFiles === undefined)
    return "no base ref holds the policy";
  if (path === undefined)
    return "the policy names no attestation_trust file";
  const file = readTrustFile(path, { cwd: resolved.cwd, subjectSha: "", actor: "", changedFiles: [], env: resolved.env, trustFiles });
  if (!file.ok)
    return file.error;
  try {
    return parseAttestationTrust(file.data);
  } catch (error) {
    if (isGatesError(error))
      return error.message;
    throw error;
  }
}
function changedPaths(resolved, check, address, from) {
  const res = runCommand(["git", "diff", "--name-only", "--no-renames", "-z", "--end-of-options", from, address.subject_sha, "--"], {
    cwd: resolved.cwd,
    env: resolved.env,
    timeoutMs: 30000,
    raw: true
  });
  if (res.status !== 0)
    return { detail: `the attested commit ${from} is not in this clone` };
  const inputs = new Set(address.files.map((f) => f.path));
  const globs = check.inputs?.paths ?? [];
  const workspace = check.inputs?.workspace_package;
  const changed = res.stdout.split("\x00").filter((path) => path !== "" && (inputs.has(path) || matchesGlobList(globs, path) || workspace !== undefined && path.startsWith(`${workspace}/`)));
  if (changed.length === 0)
    return { detail: "no input file differs: the check definition, or a removed dependency, does" };
  return { changed_paths: changed.slice(0, CHANGED_PATHS_MAX).map((path) => JSON.stringify(path).slice(1, -1)) };
}
var HOSTED_REASONS = new Set([
  "verdict_not_pass",
  "signer_revoked",
  "tier_too_low",
  "expired",
  "signer_untrusted",
  "signature_invalid"
]);
async function judge(candidates, tier1) {
  const { resolved, req, check, accept, pinned, address, records, hosted, repository } = candidates;
  const now = Math.floor(Date.now() / 1000);
  const reasons = new Set;
  let skip;
  let stale;
  const remote = hosted?.record;
  if (hosted?.miss === "verdict_not_pass")
    return miss("verdict_not_pass");
  if (hosted?.miss !== undefined && HOSTED_REASONS.has(hosted.miss))
    reasons.add(hosted.miss);
  for (const raw of remote === undefined ? records : [...records, remote]) {
    const named = raw;
    if (named?.check_id !== req.check_id || named.pack !== req.pack)
      continue;
    const result = await verifySignedAttestation(raw, pinned.trust, { now });
    if (!result.ok) {
      reasons.add(result.code);
      continue;
    }
    const verified = result.verified;
    const { attestation, mandate_proof } = verified;
    if (raw === remote && mandate_proof !== undefined && pinned.trust.mandate?.repository.toLowerCase() !== repository) {
      reasons.add("signer_untrusted");
      continue;
    }
    const names = [attestation.attestation_sha, verified.iss, mandate_proof?.chain_digest, mandate_proof?.root_digest];
    if (names.some((name) => name !== undefined && pinned.revoked.has(name))) {
      reasons.add("signer_revoked");
      continue;
    }
    const sameAddress = attestation.inputs_sha === address.inputs_sha && attestation.env_digest === address.env_digest;
    if (sameAddress && attestation.verdict !== "pass")
      return miss("verdict_not_pass");
    const decision = attestedSkip(verified, {
      check_id: req.check_id,
      pack: req.pack,
      inputs_sha: address.inputs_sha,
      env_digest: address.env_digest,
      min_tier: tier1 && accept.min_tier === "tier-c" ? "tier-b" : accept.min_tier,
      ...accept.max_age_seconds !== undefined ? { max_age: { seconds: accept.max_age_seconds, now } } : {}
    });
    if (isAttestedSkip(decision)) {
      skip = decision;
      continue;
    }
    reasons.add(decision.reason);
    if (decision.reason === "inputs_sha_mismatch" && (stale === undefined || attestation.signed_at > stale.at)) {
      stale = { from: attestation.subject_sha, at: attestation.signed_at };
    }
  }
  if (skip !== undefined) {
    if (accept.sample_rerun_rate === 0)
      return skip;
    const seed = auditSeedFromEnv(resolved.env);
    const subject = { check_id: req.check_id, inputs_sha: address.inputs_sha, subject_sha: address.subject_sha };
    if (seed !== null && !await sampledForAudit(seed, accept.sample_rerun_rate, subject))
      return skip;
    return miss("sampled_audit", {
      prior: { attestation_sha: skip.attestation_sha, subject_sha: skip.attested_from },
      ...seed === null ? { detail: "no CI run to seed the sample, so every audited check runs" } : {}
    });
  }
  const reason = REASONS.find((candidate) => reasons.has(candidate)) ?? "not_attested";
  return miss(reason, reason === "inputs_sha_mismatch" && stale !== undefined ? changedPaths(resolved, check, address, stale.from) : {});
}
async function preflightChecks(resolved, options) {
  const loaded = options.skipAttested !== undefined ? loadAttestationRecords(resolve13(resolved.cwd, options.skipAttested)) : { records: [], warnings: [] };
  const trust = loadTrust(resolved, options.baseRef);
  const tier1 = (options.surfaces ?? []).some((tag) => TIER1_SURFACES.includes(tag));
  const floor = (accept) => tier1 && accept.min_tier === "tier-c" ? "tier-b" : accept.min_tier;
  const outcomes = new Map;
  const addressed = [];
  const address = async (req) => {
    const def = resolved.checkDefs.get(req.check_id)?.def;
    const accept = req.accept_attestation;
    if (accept === undefined || accept.no_skip || req.mandate !== undefined || req.receipt !== undefined)
      return miss("no_skip_policy");
    if (def?.kind !== "shell" || def.inputs === undefined)
      return miss("no_skip_policy", { detail: "only a shell check with inputs can be skipped" });
    if (typeof trust === "string")
      return miss("trust_unpinned", { detail: trust });
    try {
      addressed.push({ req, check: def, accept, address: await addressCheck(resolved.cwd, def, resolved.env) });
    } catch (error) {
      if (isGatesError(error) && (error.code === "dirty_tree" || error.code === "inputs_unresolved")) {
        return miss(error.code, { detail: error.message });
      }
      throw error;
    }
    return;
  };
  for (const req of resolved.plan) {
    const missed = await address(req);
    if (missed !== undefined)
      outcomes.set(req.check_id, missed);
  }
  const addresses = new Map(addressed.map((one) => [one.req.check_id, one.address]));
  if (typeof trust === "string")
    return { outcomes, addresses, warnings: loaded.warnings };
  const cache = options.hosted === undefined ? undefined : await consultHostedCache(options.hosted, trust, addressed.map(({ req, accept, address }) => ({
    check_id: req.check_id,
    pack: req.pack,
    inputs_sha: address.inputs_sha,
    env_digest: address.env_digest,
    min_tier: floor(accept),
    ...accept.max_age_seconds !== undefined ? { max_age_seconds: accept.max_age_seconds } : {}
  })));
  const repository = cache === undefined ? null : currentRepository(resolved.cwd, resolved.env);
  for (const { req, check, accept, address } of addressed) {
    const hosted = cache?.answers.get(req.check_id);
    const candidates = { resolved, req, check, accept, pinned: cache?.trust ?? trust, address, records: loaded.records, repository };
    outcomes.set(req.check_id, await judge(hosted === undefined ? candidates : { ...candidates, hosted }, tier1));
  }
  return { outcomes, addresses, warnings: [...loaded.warnings, ...cache?.warnings ?? []] };
}

// src/runner/resolve-plan.ts
import { resolve as resolve15 } from "node:path";

// src/core/policy-requirements.ts
var isRecord27 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseRequirement(raw, ctx) {
  if (typeof raw === "string") {
    if (raw.startsWith("mandate:"))
      return { kind: "mandate", scope: raw };
    if (raw.startsWith("receipt:")) {
      const gate = raw.slice("receipt:".length);
      if (!GATE_NAME_RE.test(gate))
        throw new GatesError("policy_invalid", `${ctx} receipt gate must be a kebab-case slug`);
      return { kind: "receipt", gate };
    }
    if (PACK_REF_RE.test(raw))
      return { kind: "pack", pack: raw };
    if (CHECK_ID_RE.test(raw))
      return { kind: "check", check: raw };
    throw new GatesError("policy_invalid", `${ctx} must be a pack@major, pack/check, mandate:<scope>, or receipt:<gate>`);
  }
  if (!isRecord27(raw)) {
    throw new GatesError("policy_invalid", `${ctx} must be a string or requirement object`);
  }
  const accept = raw.accept_attestation === undefined ? {} : { accept_attestation: parseAcceptAttestation(raw.accept_attestation, ctx) };
  if (typeof raw.check === "string" && CHECK_ID_RE.test(raw.check)) {
    return { kind: "check", check: raw.check, ...accept };
  }
  if (typeof raw.pack === "string" && PACK_REF_RE.test(raw.pack)) {
    return { kind: "pack", pack: raw.pack, ...accept };
  }
  if (raw.accept_attestation !== undefined) {
    throw new GatesError("policy_invalid", `${ctx}.accept_attestation is only allowed on a pack or check requirement`);
  }
  if (typeof raw.receipt === "string") {
    if (!GATE_NAME_RE.test(raw.receipt))
      throw new GatesError("policy_invalid", `${ctx}.receipt must be a kebab-case gate slug`);
    const opts = validateReceiptOptions(raw, ctx, "policy_invalid", ["receipt"]);
    return { kind: "receipt", gate: raw.receipt, ...opts };
  }
  if (typeof raw.mandate === "string" && raw.mandate.startsWith("mandate:")) {
    return {
      kind: "mandate",
      scope: raw.mandate,
      ...typeof raw.proof_path === "string" ? { proof_path: raw.proof_path } : {},
      ...typeof raw.proof_env === "string" ? { proof_env: raw.proof_env } : {},
      ...typeof raw.jwks_path === "string" ? { jwks_path: raw.jwks_path } : {},
      ...typeof raw.expected_rp_id === "string" ? { expected_rp_id: raw.expected_rp_id } : {},
      ...typeof raw.expected_origin === "string" ? { expected_origin: raw.expected_origin } : {},
      ...typeof raw.expected_org_id === "string" ? { expected_org_id: raw.expected_org_id } : {},
      ...typeof raw.expected_issuer === "string" ? { expected_issuer: raw.expected_issuer } : {}
    };
  }
  throw new GatesError("policy_invalid", `${ctx} requirement object must specify pack, check, mandate, or receipt`);
}

// src/core/policy-surfaces.ts
var isRecord28 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isRepoPath = (v) => typeof v === "string" && v.length > 0 && !v.startsWith("/") && !v.includes("\\") && !v.split("/").includes("..");
function validatePolicySurfaces(raw) {
  if (!isRecord28(raw))
    throw new GatesError("policy_invalid", "surfaces must be a map of surface tag -> object");
  const out = {};
  for (const [tag, spec] of Object.entries(raw)) {
    if (!isRecord28(spec) || Object.keys(spec).some((key) => key !== "class_taxonomy") || !isRepoPath(spec.class_taxonomy)) {
      throw new GatesError("policy_invalid", `surfaces["${tag}"] must hold only class_taxonomy, a path inside the repository`);
    }
    out[tag] = { class_taxonomy: spec.class_taxonomy };
  }
  return out;
}

// src/core/policy.ts
var GATES_POLICY_SCHEMA = "gates-policy@2";
var POLICY_MAX_BYTES = 256 * 1024;
var isRecord29 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var RULE_ID_RE = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;
function readStringArray(raw, ctx) {
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== "string" || x.length === 0)) {
    throw new GatesError("policy_invalid", `${ctx} must be an array of non-empty strings`);
  }
  return raw;
}
function parseWhen(raw, ctx) {
  if (raw === undefined)
    return { always: true };
  if (!isRecord29(raw))
    throw new GatesError("policy_invalid", `${ctx}.when must be an object`);
  const allowed = new Set(["paths", "labels", "surface", "branches", "always"]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) {
      throw new GatesError("policy_invalid", `${ctx}.when has unknown field "${key}"`);
    }
  }
  if (raw.always !== undefined && typeof raw.always !== "boolean") {
    throw new GatesError("policy_invalid", `${ctx}.when.always must be a boolean`);
  }
  return {
    ...raw.paths !== undefined ? { paths: readStringArray(raw.paths, `${ctx}.when.paths`) } : {},
    ...raw.labels !== undefined ? { labels: readStringArray(raw.labels, `${ctx}.when.labels`) } : {},
    ...raw.surface !== undefined ? { surface: readStringArray(raw.surface, `${ctx}.when.surface`) } : {},
    ...raw.branches !== undefined ? { branches: readStringArray(raw.branches, `${ctx}.when.branches`) } : {},
    ...raw.always !== undefined ? { always: raw.always } : {}
  };
}
function validateGatesPolicy(raw) {
  if (!isRecord29(raw))
    throw new GatesError("policy_invalid", "Policy root must be an object");
  if (raw.schema !== GATES_POLICY_SCHEMA) {
    throw new GatesError("policy_invalid", `Expected schema "${GATES_POLICY_SCHEMA}"`);
  }
  const packs = raw.packs === undefined ? [] : readStringArray(raw.packs, "packs");
  const config = {};
  if (raw.config !== undefined) {
    if (!isRecord29(raw.config))
      throw new GatesError("policy_invalid", "config must be a map of check_id -> object");
    for (const [k, v] of Object.entries(raw.config)) {
      if (!CHECK_ID_RE.test(k) || !isRecord29(v)) {
        throw new GatesError("policy_invalid", `config["${k}"] must key a valid check id to an object`);
      }
      config[k] = v;
    }
  }
  const receipts = raw.receipts !== undefined ? validatePolicyReceiptsConfig(raw.receipts) : undefined;
  const surfaces = raw.surfaces !== undefined ? validatePolicySurfaces(raw.surfaces) : undefined;
  const trust = raw.attestation_trust;
  if (trust !== undefined && (typeof trust !== "string" || trust.length === 0)) {
    throw new GatesError("policy_invalid", "attestation_trust must be a file path");
  }
  if (!Array.isArray(raw.rules) || raw.rules.length === 0) {
    throw new GatesError("policy_invalid", "rules must be a non-empty array");
  }
  const seenIds = new Set;
  const rules = raw.rules.map((item, idx) => {
    const ctx = `rules[${idx}]`;
    if (!isRecord29(item))
      throw new GatesError("policy_invalid", `${ctx} must be an object`);
    if (typeof item.id !== "string" || !RULE_ID_RE.test(item.id)) {
      throw new GatesError("policy_invalid", `${ctx}.id must be a non-empty kebab-case identifier`);
    }
    if (seenIds.has(item.id)) {
      throw new GatesError("policy_invalid", `Duplicate rule id "${item.id}"`);
    }
    seenIds.add(item.id);
    const when = parseWhen(item.when, ctx);
    if (!Array.isArray(item.require) || item.require.length === 0) {
      throw new GatesError("policy_invalid", `${ctx}.require must be a non-empty array`);
    }
    const require2 = item.require.map((req, rIdx) => parseRequirement(req, `${ctx}.require[${rIdx}]`));
    const tier1 = when.surface?.find((tag) => TIER1_SURFACES.includes(tag));
    if (tier1 !== undefined && require2.some((r) => (r.kind === "pack" || r.kind === "check") && r.accept_attestation?.min_tier === "tier-c")) {
      throw new GatesError("policy_invalid", `${ctx} covers the ${tier1} surface, which never accepts tier-c`);
    }
    return { id: item.id, when, require: require2 };
  });
  return { schema: GATES_POLICY_SCHEMA, packs, config, ...receipts !== undefined ? { receipts } : {}, ...trust !== undefined ? { attestation_trust: trust } : {}, ...surfaces !== undefined ? { surfaces } : {}, rules };
}
function parseGatesPolicyYaml(source) {
  if (new TextEncoder().encode(source).byteLength > POLICY_MAX_BYTES) {
    throw new GatesError("policy_too_large", `Policy exceeds ${POLICY_MAX_BYTES}-byte maximum`);
  }
  const doc = $parseDocument(source, { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) {
    throw new GatesError("policy_invalid", `YAML parse error: ${doc.errors[0].code}`);
  }
  return validateGatesPolicy(doc.toJS({ maxAliasCount: 25 }));
}
async function policySha256(policy) {
  return sha256Hex(canonicalJson(policy));
}
function ruleMatches(when, ctx) {
  if (when.always === false)
    return false;
  if (when.paths !== undefined) {
    if (!ctx.changedFiles.some((file) => matchesGlobList(when.paths, file)))
      return false;
  }
  if (when.labels !== undefined) {
    const labelSet = new Set(ctx.labels);
    if (!when.labels.some((l) => labelSet.has(l)))
      return false;
  }
  if (when.surface !== undefined) {
    const surfSet = new Set(ctx.surfaces);
    if (!when.surface.some((s) => surfSet.has(s)))
      return false;
  }
  if (when.branches !== undefined) {
    if (ctx.branch === undefined || !matchesGlobList(when.branches, ctx.branch))
      return false;
  }
  return true;
}
function evaluatePolicyRules(policy, packs, ctx) {
  const checkToPack = new Map;
  for (const pack of packs.values()) {
    for (const check of pack.checks) {
      checkToPack.set(check.id, pack.pack);
    }
  }
  const acc = new Map;
  const add = (checkId, pack, ruleId, mandate, receipt, accept) => {
    const existing = acc.get(checkId);
    if (existing !== undefined) {
      existing.rules.add(ruleId);
      const merged = mergeAcceptance(existing.accept, accept);
      if (merged === undefined)
        delete existing.accept;
      else
        existing.accept = merged;
      if (receipt !== undefined) {
        existing.receipt = existing.receipt !== undefined ? mergeReceiptOptions(existing.receipt, receipt) : receipt;
      }
    } else {
      acc.set(checkId, { pack, rules: new Set([ruleId]), ...mandate !== undefined ? { mandate } : {}, ...receipt !== undefined ? { receipt } : {}, ...accept !== undefined ? { accept } : {} });
    }
  };
  for (const rule of policy.rules) {
    if (!ruleMatches(rule.when, ctx))
      continue;
    for (const req of rule.require) {
      if (req.kind === "pack") {
        const pack = packs.get(req.pack);
        if (pack === undefined)
          throw new GatesError("unknown_pack", `Policy rule "${rule.id}" requires unknown pack "${req.pack}"`);
        for (const check of pack.checks)
          add(check.id, pack.pack, rule.id, undefined, undefined, req.accept_attestation);
      } else if (req.kind === "check") {
        const ownerPack = checkToPack.get(req.check);
        if (ownerPack === undefined)
          throw new GatesError("unknown_check", `Policy rule "${rule.id}" requires unknown check "${req.check}"`);
        add(req.check, ownerPack, rule.id, undefined, undefined, req.accept_attestation);
      } else if (req.kind === "receipt") {
        add(`receipt/${req.gate}`, "policy-receipt@2", rule.id, undefined, req);
      } else {
        add(`mandate/${rule.id}`, "policy-mandate@2", rule.id, req);
      }
    }
  }
  return [...acc.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([check_id, entry]) => ({
    check_id,
    pack: entry.pack,
    rule_ids: [...entry.rules].sort(),
    ...entry.mandate !== undefined ? { mandate: entry.mandate } : {},
    ...entry.receipt !== undefined ? { receipt: entry.receipt } : {},
    ...entry.accept !== undefined ? { accept_attestation: entry.accept } : {}
  }));
}

// src/runner/policy-base.ts
import { existsSync as existsSync13, lstatSync as lstatSync3, readFileSync as readFileSync13, realpathSync as realpathSync3 } from "node:fs";
import { basename as basename2, dirname, isAbsolute as isAbsolute2, posix as posix3, relative as relative5, resolve as resolve14 } from "node:path";

// src/core/vocabulary.ts
var CLASS_HEADING = /^##[ \t]+(?:Class[ \t]+)?([A-Z]+[0-9]+)(?:[ \t]+[—–-]|:)/;
var TOP_HEADING = /^ {0,3}#{1,2}(?:[ \t]|$)/;
var SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/;
var FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
function outline(markdown) {
  const ids = [];
  let stray = false;
  let fence;
  let previous = "";
  for (const line of markdown.split(/\r\n|\n|\r/)) {
    const mark = FENCE.exec(line);
    if (fence !== undefined) {
      if (mark !== null && mark[1].startsWith(fence) && mark[2].trim() === "")
        fence = undefined;
      previous = "";
      continue;
    }
    if (mark !== null && !(mark[1].startsWith("`") && mark[2].includes("`"))) {
      fence = mark[1];
      continue;
    }
    const id = CLASS_HEADING.exec(line)?.[1];
    if (id !== undefined)
      ids.push(id);
    else if (TOP_HEADING.test(line) || previous.trim() !== "" && SETEXT_UNDERLINE.test(line))
      stray = true;
    previous = line;
  }
  return { ids, stray, unclosed: fence !== undefined };
}
var normalise = (text) => text.replace(/\r\n/g, `
`).replace(/\n+$/, "");
function classifyVocabulary(base, head) {
  const wider = (detail) => ({ verdict: "wider", detail });
  if (base.kind === "symlink" || head.kind === "symlink")
    return wider("is a symlink, whose target is not compared");
  if (head.kind === "absent")
    return base.kind === "absent" ? { verdict: "same", detail: "absent" } : wider("deleted");
  if (base.kind === "absent")
    return { verdict: "tighter", detail: "added" };
  const before = normalise(base.text);
  const after = normalise(head.text);
  if (before === after)
    return { verdict: "same", detail: "unchanged" };
  if (before !== "" && !after.startsWith(`${before}
`))
    return wider("existing text changed; only appended classes tighten");
  const tail = after.slice(before.length).replace(/^\n+/, "");
  const added = outline(tail);
  if (outline(before).unclosed || added.unclosed)
    return wider("has an unclosed code fence");
  if (!CLASS_HEADING.test(tail) || added.stray)
    return wider("text added outside a new class section");
  const ids = outline(after).ids;
  const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (repeated.length > 0)
    return wider(`repeats class ${repeated.join(", ")}`);
  return { verdict: "tighter", detail: `classes added: ${added.ids.join(", ")}` };
}

// src/core/policy-monotone.ts
var same = (a, b) => canonicalJson(a ?? null) === canonicalJson(b ?? null);
var minus = (a, b) => a.filter((x) => !b.includes(x));
var jwksPaths = (holders) => holders.flatMap((h) => h?.jwks_path ?? []);
var packTrustPaths = (packs) => [
  ...new Set(jwksPaths(packs.flatMap((pack) => pack.checks)))
];
function trustAnchorPaths(policy, packs) {
  const named = jwksPaths([policy.receipts, ...policy.rules.flatMap((rule) => rule.require)]);
  const trust = policy.attestation_trust !== undefined ? [policy.attestation_trust] : [];
  return [...new Set([...named, ...packTrustPaths(packs), ...trust])];
}
function governedPaths(policy, packs) {
  return [...new Set([...trustAnchorPaths(policy, packs), ...Object.values(policy.surfaces ?? {}).map((s) => s.class_taxonomy)])];
}
function orderPatterns(base, head, globs) {
  if (base === undefined)
    return head === undefined ? "same" : "wider";
  if (head === undefined)
    return "tighter";
  if (same(base, head))
    return "same";
  const negated = (p) => globs && p.startsWith("!");
  if (![...base, ...head].some(negated)) {
    if (minus(base, head).length > 0)
      return "wider";
    return minus(head, base).length > 0 ? "tighter" : "same";
  }
  const kept = base.filter((p) => !negated(p) || head.includes(p));
  let next = 0;
  for (const pattern of head) {
    if (pattern === kept[next])
      next += 1;
    else if (negated(pattern))
      return "wider";
  }
  return next === kept.length ? "tighter" : "wider";
}
function classifyWhen(base, head, emit) {
  for (const field of ["paths", "branches", "labels", "surface"]) {
    const b = base[field];
    const h = head[field];
    const removed = minus(b ?? [], h ?? []);
    const added = minus(h ?? [], b ?? []);
    const parts = [...removed.length > 0 ? [`removed ${removed.join(", ")}`] : [], ...added.length > 0 ? [`added ${added.join(", ")}`] : []];
    emit(`when.${field}`, orderPatterns(b, h, field === "paths" || field === "branches"), parts.join("; ") || "reordered or emptied");
  }
  const off = (w) => w.always === false;
  emit("when.always", off(base) === off(head) ? "same" : off(head) ? "wider" : "tighter", off(head) ? "rule disabled" : "rule enabled");
}
var RECEIPT_FIELDS = [
  ["issue", "fixed"],
  ["receipt_path", "fixed"],
  ["store_url", "fixed"],
  ["token_env", "fixed"],
  ["jwks_path", "expected"],
  ["expected_org_id", "expected"],
  ["expected_issuer", "expected"],
  ["allow_insecure_http", { loose: true }]
];
function orderField(kind, base, head) {
  if (typeof kind === "object") {
    const isLoose = (v) => v === kind.loose;
    return isLoose(base) === isLoose(head) ? "same" : isLoose(head) ? "wider" : "tighter";
  }
  if (base === head)
    return "same";
  return kind === "expected" && base === undefined ? "tighter" : "wider";
}
var defaultsOf = (r) => {
  if (r === undefined)
    return {};
  const { path, ...rest } = r;
  return { ...rest, ...path !== undefined ? { receipt_path: path } : {} };
};
function classifyReceipt(base, head, bDef, hDef, emit) {
  for (const [field, kind] of RECEIPT_FIELDS) {
    if (base[field] === undefined && head[field] === undefined)
      continue;
    const b = base[field] ?? bDef[field];
    const h = head[field] ?? hDef[field];
    const moved = kind === "fixed" && base[field] === undefined !== (head[field] === undefined);
    emit(field, moved ? "wider" : orderField(kind, b, h), `${String(b ?? "unset")} -> ${String(h ?? "unset")}`);
  }
  const strict = (field, holds) => {
    const [b, h] = [base[field] === holds, head[field] === holds];
    emit(field, b === h ? "same" : h ? "tighter" : "wider", `${String(base[field] ?? "unset")} -> ${String(head[field] ?? "unset")}`);
  };
  strict("allow_skipped", false);
  strict("require_human_grant", true);
}
function receiptsByGate(rule) {
  const out = new Map;
  for (const req of rule.require) {
    if (req.kind !== "receipt")
      continue;
    const seen = out.get(req.gate);
    out.set(req.gate, seen === undefined ? req : mergeReceiptOptions(seen, req));
  }
  return out;
}
var MANDATE_PINS = ["jwks_path", "expected_org_id", "expected_issuer"];
function pinsOnlyAdded(base, head, bDef, hDef) {
  const bare = (req) => ({ ...req, jwks_path: null, expected_org_id: null, expected_issuer: null });
  if (head === undefined || !same(bare(base), bare(head)))
    return false;
  return MANDATE_PINS.every((pin) => orderField("expected", base[pin] ?? bDef[pin], head[pin] ?? hDef[pin]) !== "wider");
}
var namedChecks = (rule) => rule.require.flatMap((req) => req.kind === "pack" ? [req.pack] : req.kind === "check" ? [req.check] : []);
function classifyRequire(base, head, bDef, hDef, emit) {
  const lost = minus(namedChecks(base), namedChecks(head));
  const gained = minus(namedChecks(head), namedChecks(base));
  if (lost.length > 0)
    emit("require", "wider", `removed ${lost.join(", ")}`);
  if (gained.length > 0)
    emit("require", "tighter", `added ${gained.join(", ")}`);
  const [accepted, accepts] = [acceptanceByName(base), acceptanceByName(head)];
  for (const [name, before] of accepted) {
    if (accepts.has(name))
      emit(`accept_attestation ${name}`, orderAcceptance(before, accepts.get(name)), "accepted attestations changed");
  }
  const mandates = (rule) => rule.require.filter((req) => req.kind === "mandate");
  const [bm, hm] = [mandates(base), mandates(head)];
  if (!same(bm, hm))
    emit("require.mandate", bm.every((req, i) => pinsOnlyAdded(req, hm[i], bDef, hDef)) ? "tighter" : "wider", "mandate requirements changed");
  const heads = receiptsByGate(head);
  const bases = receiptsByGate(base);
  for (const [gate, b] of bases) {
    const h = heads.get(gate);
    if (h === undefined)
      emit(`receipt:${gate}`, "wider", "requirement removed");
    else
      classifyReceipt(b, h, bDef, hDef, (field, order, detail) => emit(`receipt:${gate}.${field}`, order, detail));
  }
  for (const gate of heads.keys())
    if (!bases.has(gate))
      emit(`receipt:${gate}`, "tighter", "requirement added");
}
function classifyRedirects(rule, known, base, bDef, emit) {
  if (same(rule, known))
    return;
  for (const [gate, added] of receiptsByGate(rule)) {
    for (const other of base.policy.rules) {
      const held = other.id === rule.id ? undefined : receiptsByGate(other).get(gate);
      if (held === undefined)
        continue;
      let merged;
      try {
        merged = mergeReceiptOptions(held, added);
      } catch {
        emit(`receipt:${gate}`, "wider", `conflicts with rule ${other.id}`);
        continue;
      }
      classifyReceipt(held, merged, bDef, bDef, (field, order, detail) => {
        if (order === "wider")
          emit(`receipt:${gate}.${field}`, order, `redirects rule ${other.id}: ${detail}`);
      });
    }
  }
}
function classifyPacks(base, head, emit) {
  const defs = (side) => new Map(side.packs.flatMap((pack) => pack.checks.map((def) => [def.id, def])));
  const [bDefs, hDefs] = [defs(base), defs(head)];
  for (const [id, def] of bDefs) {
    const now = hDefs.get(id);
    if (!same(def, now))
      emit(`check ${id}`, "wider", now === undefined ? "removed" : "definition changed");
  }
  const added = [...hDefs.keys()].filter((id) => !bDefs.has(id));
  if (added.length > 0)
    emit("checks", "tighter", `added ${added.join(", ")}`);
  const members = (side) => new Map(side.packs.map((pack) => [pack.pack, pack.checks.map((def) => def.id)]));
  const hPacks = members(head);
  for (const [name, ids] of members(base)) {
    const lost = minus(ids, hPacks.get(name) ?? []);
    if (lost.length > 0)
      emit(`pack ${name}`, "wider", `no longer runs ${lost.join(", ")}`);
  }
  const [bc, hc] = [base.policy.config, head.policy.config];
  for (const id of new Set([...Object.keys(bc), ...Object.keys(hc)])) {
    if (same(bc[id], hc[id]))
      continue;
    emit(`config ${id}`, bDefs.has(id) || bc[id] !== undefined ? "wider" : "tighter", "check config changed");
  }
}
function classifyTrustFile(base, head) {
  const keys = (state) => {
    if (state.kind === "absent")
      return [];
    if (state.kind === "symlink")
      return;
    try {
      const doc = JSON.parse(state.text);
      return Array.isArray(doc?.keys) ? doc.keys.map((key) => canonicalJson(key)) : undefined;
    } catch {
      return;
    }
  };
  if (same(base, head))
    return "same";
  const [b, h] = [keys(base), keys(head)];
  if (b === undefined || h === undefined || minus(h, b).length > 0)
    return "wider";
  return minus(b, h).length > 0 ? "tighter" : "same";
}
function classifyPolicy(base, head) {
  const rows = [];
  const emitFor = (subject) => (field, order, detail) => {
    if (order !== "same")
      rows.push({ subject, field, verdict: order, detail });
  };
  const [bDef, hDef] = [defaultsOf(base.policy.receipts), defaultsOf(head.policy.receipts)];
  for (const [field, kind] of RECEIPT_FIELDS) {
    emitFor("receipts")(field, orderField(kind, bDef[field], hDef[field]), `${String(bDef[field] ?? "unset")} -> ${String(hDef[field] ?? "unset")}`);
  }
  classifyPacks(base, head, emitFor("packs"));
  const [bt, ht] = [base.policy.attestation_trust, head.policy.attestation_trust];
  emitFor("policy")("attestation_trust", bt === ht ? "same" : ht === undefined ? "tighter" : "wider", `${bt ?? "unset"} -> ${ht ?? "unset"}`);
  const heads = new Map(head.policy.rules.map((rule) => [rule.id, rule]));
  const bases = new Map(base.policy.rules.map((rule) => [rule.id, rule]));
  for (const rule of base.policy.rules) {
    const now = heads.get(rule.id);
    const emit = emitFor(`rule ${rule.id}`);
    if (now === undefined) {
      emit("rule", "wider", "removed");
      continue;
    }
    classifyWhen(rule.when, now.when, emit);
    classifyRequire(rule, now, bDef, hDef, emit);
  }
  for (const rule of head.policy.rules) {
    const emit = emitFor(`rule ${rule.id}`);
    if (!bases.has(rule.id))
      emit("rule", "tighter", "added");
    classifyRedirects(rule, bases.get(rule.id), base, bDef, emit);
  }
  const [bs, hs] = [base.policy.surfaces ?? {}, head.policy.surfaces ?? {}];
  for (const tag of new Set([...Object.keys(bs), ...Object.keys(hs)])) {
    const [b, h] = [bs[tag]?.class_taxonomy, hs[tag]?.class_taxonomy];
    emitFor(`surface ${tag}`)("class_taxonomy", b === h ? "same" : b === undefined ? "tighter" : "wider", `${b ?? "unset"} -> ${h ?? "unset"}`);
  }
  const fileOf = (side, path) => side.files.get(path) ?? { kind: "absent" };
  for (const path of new Set([...Object.values(bs), ...Object.values(hs)].map((s) => s.class_taxonomy))) {
    const { verdict, detail } = classifyVocabulary(fileOf(base, path), fileOf(head, path));
    emitFor(path)("classes", verdict, detail);
  }
  for (const path of trustAnchorPaths(base.policy, base.packs)) {
    emitFor(path)("keys", classifyTrustFile(fileOf(base, path), fileOf(head, path)), "signing keys changed");
  }
  return rows;
}

// src/runner/policy-base.ts
var unresolved3 = (detail) => new GatesError("policy_base_unresolved", `${detail}; fetch full history (fetch-depth: 0) and pass a base ref that exists`);
function gitText(source, args, failure) {
  const res = runCommand(["git", ...args], { cwd: source.cwd, env: source.env, timeoutMs: 15000, raw: true });
  if (res.status !== 0)
    throw unresolved3(failure);
  return res.stdout;
}
function resolveCommit(source, ref) {
  return gitText(source, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${ref}^{commit}`], `Cannot resolve git ref "${ref}"`).trim();
}
var repoPrefix = (source) => gitText(source, ["rev-parse", "--show-prefix"], "Cannot locate the repository root").trim();
var worktreeReader = (cwd) => (path) => {
  const stat = lstatSync3(resolve14(cwd, path), { throwIfNoEntry: false });
  if (stat === undefined)
    return { kind: "absent" };
  if (stat.isSymbolicLink())
    return { kind: "symlink" };
  return { kind: "text", text: readFileSync13(resolve14(cwd, path), "utf8") };
};
function commitReader(source, sha, prefix) {
  const seen = new Map;
  const read = (path) => {
    const repoPath = posix3.normalize(posix3.join(prefix, path));
    const failure = `Cannot read ${path} at ${sha.slice(0, 12)}`;
    const entry = gitText(source, ["ls-tree", "-z", "--full-tree", sha, "--", repoPath], failure).split("\x00")[0];
    if (entry === "")
      return { kind: "absent" };
    const [mode, type, blob] = entry.split(/[ \t]/);
    if (mode === "120000")
      return { kind: "symlink" };
    if (type !== "blob")
      throw unresolved3(`${failure}: not a regular file`);
    return { kind: "text", text: gitText(source, ["cat-file", "blob", blob], failure) };
  };
  return (path) => {
    const state = seen.get(path) ?? read(path);
    seen.set(path, state);
    return state;
  };
}
function absentAt(source, sha, prefix, read, path) {
  if (read(path).kind !== "absent")
    return false;
  const parts = posix3.normalize(posix3.join(prefix, path)).split("/");
  for (let depth = 1;depth < parts.length; depth++) {
    const entry = gitText(source, ["ls-tree", "-z", "--full-tree", sha, "--", parts.slice(0, depth).join("/")], `Cannot read ${path}`);
    if (/^(?:120000|160000) /.test(entry))
      throw unresolved3(`${path} at ${sha.slice(0, 12)} is below a symlink or submodule`);
  }
  return true;
}
function textAt(read, path, where) {
  const state = read(path);
  if (state.kind !== "text")
    throw unresolved3(`${path} at ${where} is ${state.kind === "absent" ? "missing" : "a symlink"}`);
  return state.text;
}
function realPath(path) {
  if (existsSync13(path))
    return realpathSync3(path);
  const parent = dirname(path);
  return parent === path ? path : resolve14(realPath(parent), basename2(path));
}
function insideRepo(source, prefix, path) {
  const abs = resolve14(source.cwd, path);
  const realCwd = realpathSync3(source.cwd);
  for (const [cwd, target] of [[source.cwd, abs], [realCwd, abs], [realCwd, realPath(abs)]]) {
    const fromCwd = relative5(cwd, target).replaceAll("\\", "/");
    if (!isAbsolute2(fromCwd) && !/^\.\.(\/|$)/.test(posix3.normalize(posix3.join(prefix, fromCwd))))
      return fromCwd;
  }
  return;
}
function trustFilesAt(source, prefix, read, paths) {
  return new Map(paths.flatMap((path) => {
    const inRepo = insideRepo(source, prefix, path);
    if (inRepo === undefined)
      return [];
    const state = read(inRepo);
    return [[path, state.kind === "text" ? state.text : null]];
  }));
}
function loadNamedPacks(refs, source) {
  const { baseRef } = source;
  const fromDisk = (ref) => loadCheckPack(ref, source.cwd);
  if (baseRef === undefined || baseRef.length === 0 || refs.every((ref) => getBuiltinPack(ref) !== undefined)) {
    return { adopted: [], pinned: refs.map(fromDisk), trustFiles: new Map };
  }
  const prefix = repoPrefix(source);
  const tip = resolveCommit(source, baseRef);
  const readTip = commitReader(source, tip, prefix);
  const adopted = [];
  const pinned = [];
  for (const ref of refs) {
    const path = getBuiltinPack(ref) === undefined ? insideRepo(source, prefix, ref) : undefined;
    if (path === undefined)
      pinned.push(fromDisk(ref));
    else if (absentAt(source, tip, prefix, readTip, path))
      adopted.push(fromDisk(ref));
    else
      pinned.push(parseCheckPackYaml(textAt(readTip, path, baseRef)));
  }
  return { adopted, pinned, trustFiles: trustFilesAt(source, prefix, readTip, packTrustPaths(pinned)) };
}
function loadHead(source) {
  const abs = resolve14(source.cwd, source.policyPath);
  if (!existsSync13(abs))
    throw new GatesError("policy_not_found", `Policy file not found: ${abs}`);
  const policy = parseGatesPolicyYaml(readFileSync13(abs, "utf8"));
  return { policy, packs: policy.packs.map((ref) => loadCheckPack(ref, source.cwd)) };
}
function loadJudgingPolicy(source) {
  const local = () => ({ ...loadHead(source), deltas: [] });
  if (source.baseRef === undefined || source.baseRef.length === 0)
    return local();
  const tip = resolveCommit(source, source.baseRef);
  const target = source.headRef === undefined ? "HEAD" : resolveCommit(source, source.headRef);
  const prefix = repoPrefix(source);
  const readTip = commitReader(source, tip, prefix);
  const trustFilesOf = (side) => trustFilesAt(source, prefix, readTip, trustAnchorPaths(side.policy, side.packs));
  const policyPath = insideRepo(source, prefix, source.policyPath);
  if (policyPath === undefined) {
    const own = local();
    return { ...own, trustFiles: trustFilesOf(own) };
  }
  const sideAt = (read, where) => {
    const policy = parseGatesPolicyYaml(textAt(read, policyPath, where));
    return { policy, packs: policy.packs.map((ref) => getBuiltinPack(ref) ?? parseCheckPackYaml(textAt(read, ref, where))) };
  };
  const filesAt = (read, paths) => new Map(paths.filter((path) => !isAbsolute2(path)).map((path) => [path, read(path)]));
  if (absentAt(source, tip, prefix, readTip, policyPath))
    return local();
  const bar = sideAt(readTip, source.baseRef);
  const trustFiles = trustFilesOf(bar);
  const found = findMergeBase(tip, target, source.baseRef, source);
  if (!found.ok)
    throw new GatesError("policy_base_unresolved", found.error);
  const fork = found.sha;
  const readFork = fork === tip ? readTip : commitReader(source, fork, prefix);
  if (readFork(policyPath).kind === "absent")
    return { ...bar, trustFiles, deltas: [] };
  const before = sideAt(readFork, "the merge-base");
  const readHead = source.headRef === undefined ? worktreeReader(source.cwd) : commitReader(source, target, prefix);
  if (readHead(policyPath).kind === "symlink") {
    const detail = "is now a symlink, whose target is not compared";
    return { ...bar, trustFiles, deltas: [{ subject: source.policyPath, field: "file", verdict: "wider", detail }] };
  }
  const after = source.headRef === undefined ? loadHead(source) : sideAt(readHead, source.headRef);
  const paths = [...new Set([...governedPaths(before.policy, before.packs), ...governedPaths(after.policy, after.packs)])];
  const deltas = classifyPolicy({ ...before, files: filesAt(readFork, paths) }, { ...after, files: filesAt(readHead, paths) });
  return { ...bar, trustFiles, deltas };
}

// src/runner/resolve-plan.ts
async function resolvePlan(options) {
  const cwd = resolve15(options.cwd);
  const env = options.env ?? process.env;
  const loadedPacks = new Map;
  const checkDefs = new Map;
  const registerPack = (pack, trustFiles) => {
    loadedPacks.set(pack.pack, pack);
    for (const def of pack.checks) {
      const keys = "jwks_path" in def ? def.jwks_path : undefined;
      const held = keys !== undefined ? trustFiles?.get(keys) : undefined;
      checkDefs.set(def.id, { pack: pack.pack, def, ...keys !== undefined && held !== undefined ? { trustFiles: new Map([[keys, held]]) } : {} });
    }
  };
  const judging = options.policyPath !== undefined ? loadJudgingPolicy({
    cwd,
    policyPath: options.policyPath,
    env,
    ...options.baseRef !== undefined ? { baseRef: options.baseRef } : {},
    ...options.headRef !== undefined ? { headRef: options.headRef } : {}
  }) : undefined;
  const policy = judging?.policy;
  const policySha = policy !== undefined ? await policySha256(policy) : undefined;
  const named = loadNamedPacks(options.packs ?? [], { cwd, env, ...options.baseRef !== undefined ? { baseRef: options.baseRef } : {} });
  for (const pack of [...named.adopted, ...judging?.packs ?? []])
    registerPack(pack);
  for (const pack of named.pinned)
    registerPack(pack, named.trustFiles);
  const explicitPacks = [...named.pinned, ...named.adopted];
  if (policy === undefined && explicitPacks.length === 0) {
    throw new GatesError("invalid_arguments", "Specify at least one --pack <ref> or --policy <file> (e.g. --pack launch-readiness@1)");
  }
  const gitCtx = await resolveGitContext({
    cwd,
    ...options.baseRef !== undefined ? { baseRef: options.baseRef } : {},
    ...options.headRef !== undefined ? { headRef: options.headRef } : {},
    ...options.changedFiles !== undefined ? { explicitFiles: options.changedFiles } : {},
    ...options.actor !== undefined ? { actorOverride: options.actor } : {},
    env
  });
  if (policy !== undefined && gitCtx.diffError !== undefined) {
    throw new GatesError("policy_base_unresolved", `Cannot list the files changed since ${options.baseRef}, and path rules would match nothing: ${gitCtx.diffError}`);
  }
  const requiredMap = new Map;
  if (policy !== undefined) {
    const resolved = evaluatePolicyRules(policy, loadedPacks, {
      changedFiles: gitCtx.changedFiles,
      labels: options.labels ?? [],
      surfaces: options.surfaces ?? [],
      ...gitCtx.branch !== undefined ? { branch: gitCtx.branch } : {}
    });
    for (const req of resolved)
      requiredMap.set(req.check_id, req);
  }
  for (const pack of explicitPacks) {
    for (const check of pack.checks) {
      if (!requiredMap.has(check.id)) {
        requiredMap.set(check.id, { check_id: check.id, pack: pack.pack, rule_ids: [] });
      }
    }
  }
  const deltas = judging?.deltas ?? [];
  if (deltas.length > 0)
    requiredMap.set(MONOTONE_CHECK_ID, { check_id: MONOTONE_CHECK_ID, pack: MONOTONE_PACK, rule_ids: [] });
  const filterSet = options.checkFilter !== undefined && options.checkFilter.length > 0 ? new Set(options.checkFilter) : undefined;
  const plan = [...requiredMap.values()].filter((req) => filterSet === undefined || filterSet.has(req.check_id)).map((req) => {
    const own = req.pack === MONOTONE_PACK || req.mandate !== undefined || req.receipt !== undefined;
    return own ? req : { ...req, pack: checkDefs.get(req.check_id)?.pack ?? req.pack };
  }).sort((a, b) => a.check_id.localeCompare(b.check_id));
  return { cwd, env, judging, policy, policySha, checkDefs, gitCtx, deltas, plan };
}

// src/runner/evaluate.ts
async function findMandateWaiver(checkId, waiverProofPath, ctx) {
  const doc = readWaiverProof(waiverProofPath, ctx);
  for (const act of [`mandate:gate:skip?gate=${checkId}`, `mandate:gate:waive_evidence?requirement=${checkId}`]) {
    const proof = await verifyWaiverProof(doc, { act, undelegated: true }, ctx);
    if (proof !== undefined)
      return proof;
  }
  return;
}
async function executeCheckDefinition(def, configOverride, ctx) {
  switch (def.kind) {
    case "shell":
      return runShellCheck(def, ctx);
    case "ast-grep":
      return runAstGrepCheck(def, ctx);
    case "http-probe":
      return runHttpProbeCheck(def);
    case "mandate-verify":
      return runMandateVerifyCheck(def, ctx);
    case "receipt-verify":
      return runReceiptVerifyCheck(def, ctx);
    case "builtin":
      return runBuiltinCheck(def.handler, { ...def.defaults ?? {}, ...configOverride }, ctx);
  }
}
async function runGates(options) {
  if (options.hosted !== undefined)
    assertHostedUrl(options.hosted);
  const resolved = await resolvePlan(options);
  const { cwd, env, judging, policy, policySha, checkDefs, gitCtx, deltas, plan } = resolved;
  const preflight = options.skipAttested !== undefined || options.hosted !== undefined ? await preflightChecks(resolved, options) : undefined;
  const signed = [];
  const mismatches = [];
  const reports = [];
  const runCtx = {
    cwd,
    subjectSha: gitCtx.subjectSha,
    actor: gitCtx.actor,
    changedFiles: gitCtx.changedFiles,
    ...gitCtx.branch !== undefined ? { branch: gitCtx.branch } : {},
    ...options.onboardingUrl !== undefined ? { onboardingUrl: options.onboardingUrl } : {},
    ...options.mandateProofPath !== undefined ? { mandateProofPath: options.mandateProofPath } : {},
    ...options.issue !== undefined ? { issue: options.issue } : {},
    ...options.receiptsPath !== undefined ? { receiptsPath: options.receiptsPath } : {},
    ...options.receiptStoreUrl !== undefined ? { receiptStoreUrl: options.receiptStoreUrl } : {},
    ...policy?.receipts !== undefined ? { receiptDefaults: policy.receipts } : {},
    receiptCache: new Map,
    ...judging?.trustFiles !== undefined ? { trustFiles: judging.trustFiles } : {},
    env
  };
  const attestations = [];
  for (const req of plan) {
    let result;
    if (req.pack === MONOTONE_PACK) {
      result = await runMonotoneCheck(deltas, options.waiverProofPath, runCtx);
    } else if (req.mandate !== undefined) {
      const { kind: _ignoredKind, scope, ...mandateFields } = req.mandate;
      result = await runMandateVerifyCheck({ id: req.check_id, kind: "mandate-verify", required_scope: scope, ...mandateFields }, runCtx);
    } else if (req.receipt !== undefined) {
      const { kind: _ignoredKind, ...receiptFields } = req.receipt;
      result = await runReceiptVerifyCheck({ id: req.check_id, kind: "receipt-verify", ...receiptFields }, runCtx);
    } else {
      const entry = checkDefs.get(req.check_id);
      if (entry === undefined) {
        throw new GatesError("unknown_check", `Check "${req.check_id}" is not registered in any loaded pack`);
      }
      const cfg = policy?.config[req.check_id] ?? {};
      const outcome = preflight?.outcomes.get(req.check_id);
      const addressed = entry.def.kind === "shell" && entry.def.inputs !== undefined ? entry.def : undefined;
      if (isAttestedSkip(outcome)) {
        result = { verdict: "pass", evidence: { kind: "attested-skip", summary: describeSkip(outcome) } };
      } else if (addressed !== undefined && options.signer !== undefined) {
        const record = await attestCheck({ cwd, pack: req.pack, check: addressed, actor: gitCtx.actor, signer: options.signer, env });
        signed.push(record);
        result = { verdict: record.verdict, evidence: record.evidence };
      } else if (addressed !== undefined && preflight !== undefined) {
        const run = addressedRun(addressed, env);
        result = runShellCheck(run.check, { ...runCtx, env: run.env });
      } else {
        result = await executeCheckDefinition(entry.def, cfg, entry.trustFiles !== undefined ? { ...runCtx, trustFiles: entry.trustFiles } : runCtx);
      }
      const missed = outcome !== undefined && !isAttestedSkip(outcome) ? outcome : undefined;
      if (missed !== undefined) {
        result = { ...result, evidence: { ...result.evidence, summary: `${describeMiss(missed)} — ${result.evidence.summary}` } };
      }
      if (missed?.prior !== undefined && result.verdict !== "pass") {
        mismatches.push(req.check_id);
        const address = preflight.addresses.get(req.check_id);
        reports.push({
          schema: "gate-audit-mismatch@1",
          check_id: req.check_id,
          pack: req.pack,
          subject_sha: address.subject_sha,
          inputs_sha: address.inputs_sha,
          env_digest: address.env_digest,
          prior_attestation_sha: missed.prior.attestation_sha
        });
        const detail = `attestation_audit_mismatch: record ${missed.prior.attestation_sha} says pass at ${missed.prior.subject_sha}`;
        result = { verdict: "fail", evidence: { ...result.evidence, summary: `${detail}
${result.evidence.summary}` } };
      }
    }
    if (result.verdict === "fail" && req.pack !== MONOTONE_PACK && !mismatches.includes(req.check_id) && options.waiverProofPath !== undefined) {
      const waiver = await findMandateWaiver(req.check_id, options.waiverProofPath, runCtx);
      if (waiver !== undefined) {
        result = {
          verdict: "waived",
          evidence: result.evidence,
          mandateProof: waiver,
          waiverReason: `Waived by verified Mandate proof (${waiver.scope})`,
          ...result.legacyReceipt !== undefined ? { legacyReceipt: result.legacyReceipt } : {}
        };
      }
    }
    const att = await emitAttestation({
      subject_sha: gitCtx.subjectSha,
      check_id: req.check_id,
      pack: req.pack,
      verdict: result.verdict,
      actor: gitCtx.actor,
      evidence: result.evidence,
      ...result.mandateProof !== undefined ? { mandate_proof: result.mandateProof } : {},
      ...policySha !== undefined ? { policy_sha: policySha } : {},
      ...req.rule_ids.length > 0 ? { rule_ids: req.rule_ids } : {},
      ...result.waiverReason !== undefined ? { waiver_reason: result.waiverReason } : {},
      ...result.legacyReceipt !== undefined ? { legacy_receipt: result.legacyReceipt } : {}
    });
    attestations.push(att);
  }
  const bundle = await buildAttestationBundle({
    subject_sha: gitCtx.subjectSha,
    ...policySha !== undefined ? { policy_sha: policySha } : {},
    attestations
  });
  const uploads = options.hosted !== undefined && signed.length > 0 ? await uploadAttestations(options.hosted, signed) : [];
  const unreported = options.hosted !== undefined && reports.length > 0 ? await reportAuditMismatches(options.hosted, reports) : [];
  return { bundle, signed, mismatches, warnings: [...preflight?.warnings ?? [], ...uploads, ...unreported] };
}

// src/cli/args-flags.ts
function takeValue(argv, index, flag, inlineVal) {
  if (inlineVal !== undefined)
    return { value: inlineVal, nextIndex: index };
  const next = argv[index + 1];
  if (next === undefined || next.startsWith("--")) {
    throw new GatesError("invalid_arguments", `Flag ${flag} requires a value`);
  }
  return { value: next, nextIndex: index + 1 };
}
function splitFlag(raw) {
  if (!raw.startsWith("--"))
    return { flag: raw };
  const eq = raw.indexOf("=");
  if (eq === -1)
    return { flag: raw };
  return { flag: raw.slice(0, eq), inline: raw.slice(eq + 1) };
}

// src/cli/args-hosted.ts
var HOSTED_VALUE_FLAGS = {
  "--api-url": "apiUrl",
  "--token": "token",
  "--token-env": "tokenEnv"
};
var HOSTED_HELP_TEXT = `  --api-url <url>              Hosted attestation cache (https). Needs --token or --token-env
  --token <token>              Bearer for --api-url: gates:read to look up, gates:attest to upload
  --token-env <name>           Read the bearer from this environment variable instead
  --require-cache              Exit 1 when the hosted cache cannot be read, instead of running checks`;
function hostedOptions(args, env) {
  const { apiUrl, token, tokenEnv, requireCache = false } = args;
  if (apiUrl === undefined && token === undefined && tokenEnv === undefined && !requireCache)
    return;
  const refuse = (detail) => {
    throw new GatesError("invalid_arguments", detail);
  };
  if (token !== undefined && tokenEnv !== undefined)
    refuse("Give --token or --token-env, not both");
  const bearer = (token ?? (tokenEnv === undefined ? undefined : env[tokenEnv]))?.trim();
  if (apiUrl === undefined || apiUrl === "")
    return refuse("--token and --require-cache need --api-url; a token is never sent to a default host");
  if (!bearer)
    return refuse(tokenEnv !== undefined ? `--token-env ${tokenEnv} is unset or empty` : "--api-url needs --token or --token-env");
  return { apiUrl, token: bearer, ...requireCache ? { requireCache } : {} };
}

// src/cli/args-plan.ts
function parsePlanArgs(argv, defaultCwd) {
  const single = {};
  const many = {
    "--pack": [],
    "--check": [],
    "--file": [],
    "--label": [],
    "--surface": []
  };
  const singles = new Set(["--cwd", "--policy", "--base", "--head", "--skip-attested", "--format", "--github-step-summary", "--github-output", ...Object.keys(HOSTED_VALUE_FLAGS)]);
  let explain = false;
  let help = false;
  let requireCache = false;
  for (let i = 0;i < argv.length; i++) {
    const { flag, inline } = splitFlag(argv[i]);
    if (flag === "--help" || flag === "-h")
      help = true;
    else if (flag === "--explain" && inline === undefined)
      explain = true;
    else if (flag === "--require-cache" && inline === undefined)
      requireCache = true;
    else if (flag === "--json" && inline === undefined)
      single["--format"] = "json";
    else if (singles.has(flag) || Object.hasOwn(many, flag)) {
      const { value, nextIndex } = takeValue(argv, i, flag, inline);
      i = nextIndex;
      if (singles.has(flag))
        single[flag] = value;
      else if (flag === "--label" || flag === "--surface")
        many[flag].push(...value.split(",").map((s) => s.trim()).filter(Boolean));
      else
        many[flag].push(value);
    } else {
      throw new GatesError("invalid_arguments", `Unknown flag or positional argument for plan: ${flag}`);
    }
  }
  const format = single["--format"] ?? "text";
  if (format !== "text" && format !== "json" && format !== "github-matrix") {
    throw new GatesError("invalid_arguments", `Invalid --format "${format}" (expected text, json, or github-matrix)`);
  }
  const optional = (key, flag) => single[flag] === undefined ? {} : { [key]: single[flag] };
  return {
    command: "plan",
    cwd: single["--cwd"] ?? defaultCwd,
    packs: many["--pack"],
    checks: many["--check"],
    labels: many["--label"],
    surfaces: many["--surface"],
    ...many["--file"].length > 0 ? { files: many["--file"] } : {},
    ...optional("policyPath", "--policy"),
    ...optional("baseRef", "--base"),
    ...optional("headRef", "--head"),
    ...optional("skipAttested", "--skip-attested"),
    ...optional("githubStepSummary", "--github-step-summary"),
    ...optional("githubOutput", "--github-output"),
    ...Object.fromEntries(Object.entries(HOSTED_VALUE_FLAGS).flatMap(([flag, key]) => Object.entries(optional(key, flag)))),
    ...requireCache ? { requireCache } : {},
    format,
    explain,
    help
  };
}

// src/cli/args.ts
function parseEvalArgs(argv, defaultCwd) {
  let cwd = defaultCwd;
  const packs = [];
  let policyPath;
  const checks = [];
  let baseRef;
  let headRef;
  let files;
  const labels = [];
  const surfaces = [];
  let actor;
  let onboardingUrl;
  let mandateProofPath;
  let waiverProofPath;
  let issue;
  let receiptsPath;
  let receiptStoreUrl;
  let outPath;
  let prCommentPath;
  let linearExtension = false;
  let agent;
  let model;
  let format = "text";
  let githubStepSummary;
  let githubOutput;
  const attested = {};
  const hosted = {};
  let i = 0;
  const readVal = (flag, inline) => {
    const r = takeValue(argv, i, flag, inline);
    i = r.nextIndex;
    return r.value;
  };
  for (;i < argv.length; i++) {
    const { flag, inline } = splitFlag(argv[i]);
    if (flag === "--help" || flag === "-h") {
      return { command: "eval", cwd, packs, checks, labels, surfaces, format, help: true };
    }
    switch (flag) {
      case "--pack":
        packs.push(readVal(flag, inline));
        break;
      case "--policy":
        policyPath = readVal(flag, inline);
        break;
      case "--cwd":
        cwd = readVal(flag, inline);
        break;
      case "--check":
        checks.push(readVal(flag, inline));
        break;
      case "--base":
        baseRef = readVal(flag, inline);
        break;
      case "--head":
        headRef = readVal(flag, inline);
        break;
      case "--file":
        files ??= [];
        files.push(readVal(flag, inline));
        break;
      case "--label":
        labels.push(...readVal(flag, inline).split(",").map((s) => s.trim()).filter(Boolean));
        break;
      case "--surface":
        surfaces.push(...readVal(flag, inline).split(",").map((s) => s.trim()).filter(Boolean));
        break;
      case "--actor":
        actor = readVal(flag, inline);
        break;
      case "--onboarding-url":
        onboardingUrl = readVal(flag, inline);
        break;
      case "--mandate-proof":
        mandateProofPath = readVal(flag, inline);
        break;
      case "--waiver-proof":
        waiverProofPath = readVal(flag, inline);
        break;
      case "--issue":
        issue = readVal(flag, inline);
        break;
      case "--receipts":
        receiptsPath = readVal(flag, inline);
        break;
      case "--receipt-store":
        receiptStoreUrl = readVal(flag, inline);
        break;
      case "--out":
        outPath = readVal(flag, inline);
        break;
      case "--pr-comment":
        prCommentPath = readVal(flag, inline);
        break;
      case "--linear-extension":
        if (inline !== undefined)
          throw new GatesError("invalid_arguments", "Flag --linear-extension takes no value");
        linearExtension = true;
        break;
      case "--agent":
        agent = readVal(flag, inline);
        break;
      case "--model":
        model = readVal(flag, inline);
        break;
      case "--format": {
        const val = readVal(flag, inline);
        if (val !== "text" && val !== "json" && val !== "github" && val !== "pr-comment") {
          throw new GatesError("invalid_arguments", `Invalid --format "${val}" (expected text, json, github, or pr-comment)`);
        }
        format = val;
        break;
      }
      case "--json":
        format = "json";
        break;
      case "--github-step-summary":
        githubStepSummary = readVal(flag, inline);
        break;
      case "--github-output":
        githubOutput = readVal(flag, inline);
        break;
      case "--skip-attested":
        attested.skipAttested = readVal(flag, inline);
        break;
      case "--sign-key":
        attested.signKey = readVal(flag, inline);
        break;
      case "--sign-proof":
        attested.signProof = readVal(flag, inline);
        break;
      case "--sign-tier": {
        const tier = readVal(flag, inline);
        if (tier !== "tier-b" && tier !== "tier-c")
          throw new GatesError("invalid_arguments", "--sign-tier must be tier-b or tier-c");
        attested.signTier = tier;
        break;
      }
      case "--require-cache":
        if (inline !== undefined)
          throw new GatesError("invalid_arguments", "Flag --require-cache takes no value");
        hosted.requireCache = true;
        break;
      default: {
        const key = HOSTED_VALUE_FLAGS[flag];
        if (key === undefined)
          throw new GatesError("invalid_arguments", `Unknown flag or positional argument: ${flag}`);
        hosted[key] = readVal(flag, inline);
      }
    }
  }
  if (attested.signKey === undefined && (attested.signProof !== undefined || attested.signTier !== undefined)) {
    throw new GatesError("invalid_arguments", "Flags --sign-proof and --sign-tier require --sign-key");
  }
  if (model !== undefined && agent === undefined) {
    throw new GatesError("invalid_arguments", "Flag --model requires --agent");
  }
  return {
    command: "eval",
    cwd,
    packs,
    checks,
    labels,
    surfaces,
    format,
    help: false,
    ...policyPath !== undefined ? { policyPath } : {},
    ...baseRef !== undefined ? { baseRef } : {},
    ...headRef !== undefined ? { headRef } : {},
    ...files !== undefined ? { files } : {},
    ...actor !== undefined ? { actor } : {},
    ...onboardingUrl !== undefined ? { onboardingUrl } : {},
    ...mandateProofPath !== undefined ? { mandateProofPath } : {},
    ...waiverProofPath !== undefined ? { waiverProofPath } : {},
    ...issue !== undefined ? { issue } : {},
    ...receiptsPath !== undefined ? { receiptsPath } : {},
    ...receiptStoreUrl !== undefined ? { receiptStoreUrl } : {},
    ...outPath !== undefined ? { outPath } : {},
    ...prCommentPath !== undefined ? { prCommentPath } : {},
    ...linearExtension ? { linearExtension } : {},
    ...agent !== undefined ? { agent } : {},
    ...model !== undefined ? { model } : {},
    ...githubStepSummary !== undefined ? { githubStepSummary } : {},
    ...githubOutput !== undefined ? { githubOutput } : {},
    ...attested,
    ...hosted
  };
}
function parseGatesArgs(argv, defaultCwd) {
  const [sub, ...rest] = argv;
  if (sub === undefined || sub === "help" || sub === "--help" || sub === "-h") {
    return { command: "help" };
  }
  if (sub === "version" || sub === "--version" || sub === "-v" || sub === "-V") {
    return { command: "version" };
  }
  if (sub === "eval")
    return parseEvalArgs(rest, defaultCwd);
  if (sub === "plan")
    return parsePlanArgs(rest, defaultCwd);
  if (sub === "packs") {
    let json = false;
    let help = false;
    for (const arg of rest) {
      if (arg === "--help" || arg === "-h")
        help = true;
      else if (arg === "--json")
        json = true;
      else
        throw new GatesError("invalid_arguments", `Unknown flag for packs: ${arg}`);
    }
    return { command: "packs", json, help };
  }
  if (sub === "verify-attestation") {
    let json = false;
    let help = false;
    let file;
    for (const arg of rest) {
      if (arg === "--help" || arg === "-h")
        help = true;
      else if (arg === "--json")
        json = true;
      else if (arg.startsWith("-"))
        throw new GatesError("invalid_arguments", `Unknown flag for verify-attestation: ${arg}`);
      else if (file === undefined)
        file = arg;
      else
        throw new GatesError("invalid_arguments", `Unexpected extra positional argument: ${arg}`);
    }
    return { command: "verify-attestation", json, help, ...file !== undefined ? { file } : {} };
  }
  throw new GatesError("invalid_arguments", `Unknown command "${sub}". Run "gates --help" for usage.`);
}

// src/cli/plan.ts
import { appendFileSync, existsSync as existsSync14 } from "node:fs";
import { resolve as resolve16 } from "node:path";

// src/runner/plan.ts
async function planGates(options) {
  if (options.hosted !== undefined)
    assertHostedUrl(options.hosted);
  const resolved = await resolvePlan(options);
  const { outcomes, addresses, warnings } = await preflightChecks(resolved, options);
  const checks = resolved.plan.map((req) => {
    const outcome = outcomes.get(req.check_id);
    const address = addresses.get(req.check_id);
    const base = {
      check_id: req.check_id,
      pack: req.pack,
      ...address !== undefined ? { inputs_sha: address.inputs_sha, env_digest: address.env_digest } : {}
    };
    if (isAttestedSkip(outcome))
      return { ...base, decision: "skip", reason: "attested", sampled: false, detail: describeSkip(outcome) };
    const { reason, detail, changed_paths } = outcome;
    return {
      ...base,
      decision: "run",
      reason,
      sampled: reason === "sampled_audit",
      ...detail !== undefined ? { detail } : {},
      ...changed_paths !== undefined ? { changed_paths } : {}
    };
  });
  const body = {
    schema: "gates-plan@1",
    subject_sha: resolved.gitCtx.subjectSha,
    ...resolved.policySha !== undefined ? { policy_sha: resolved.policySha } : {},
    checks
  };
  return { ...body, plan_sha: await sha256Hex(canonicalJson(body)), warnings };
}

// src/cli/plan.ts
var PLAN_HELP_TEXT = `Usage: gates plan [options]

Report which checks a run would skip and which it would run. Nothing is executed.

Options:
  --policy <file>              Path to gates-policy@2 YAML/JSON file (default: gates.yaml when present)
  --pack <ref>                 Built-in pack or local check-pack@1 file (repeatable)
  --base <ref>                 Git base ref: its policy and trusted signers judge the change
  --head <ref>                 Git head ref (default: HEAD)
  --skip-attested <path>       Signed gate-attestation@3 records: a file or a directory
${HOSTED_HELP_TEXT}
  --check <id>                 Filter to specific check ID(s) (repeatable)
  --file <path>                Explicit changed file path for rule matching (repeatable)
  --label <name>               Pull request label(s), comma-separated or repeatable
  --surface <name>             Surface tag(s), comma-separated or repeatable
  --cwd <dir>                  Repository directory (default: current directory)
  --format <text|json|github-matrix>  Output format (default: text)
  --json                       Shorthand for --format json
  --explain                    Show why each check runs, with the changed input paths
  --github-step-summary <path> Append a Markdown table to the step summary
  --github-output <path>       Write run-matrix, run-count, skipped-checks, sampled-checks and plan-sha
  --help, -h                   Show plan help`;
var matrix = (plan) => JSON.stringify({
  include: plan.checks.filter((c) => c.decision === "run").map((c) => ({ check: c.check_id, pack: c.pack, reason: c.reason, sampled: c.sampled }))
});
function explanation(check) {
  const lines = [...check.detail !== undefined ? [check.detail] : [], ...(check.changed_paths ?? []).map((p) => `changed: ${p}`)];
  return lines.map((line) => line.replace(/\p{Cc}+/gu, " "));
}
function text(plan, explain) {
  const skipped = plan.checks.filter((c) => c.decision === "skip").length;
  const lines = [`gates plan: ${plan.checks.length - skipped} to run, ${skipped} skipped (plan=${plan.plan_sha.slice(0, 12)})`];
  for (const check of plan.checks) {
    lines.push(`  [${check.decision === "skip" ? "SKIP" : "RUN"}] ${check.check_id} (${check.pack}) — ${check.reason}`);
    if (explain)
      lines.push(...explanation(check).map((line) => `         ${line}`));
  }
  return lines.join(`
`);
}
var cell = (value) => value.replace(/[\\`|<>[\]]/g, "\\$&").replace(/\s+/g, " ");
function summary(plan) {
  const lines = ["## Gates plan", "", "| Check | Decision | Reason |", "|---|---|---|"];
  for (const check of plan.checks)
    lines.push(`| ${cell(check.check_id)} | **${check.decision.toUpperCase()}** | ${check.reason} |`);
  lines.push("", "<details><summary>Why</summary>", "");
  for (const check of plan.checks)
    lines.push(...explanation(check).map((line) => `- ${cell(check.check_id)}: ${cell(line)}`));
  lines.push("", "</details>", "");
  return lines.join(`
`);
}
async function runPlan(args, io, cwd, env) {
  let policyPath = args.policyPath;
  if (policyPath === undefined && args.packs.length === 0 && existsSync14(resolve16(args.cwd, "gates.yaml")))
    policyPath = "gates.yaml";
  const { cwd: repo, packs, checks, files, format, explain, githubOutput, githubStepSummary, command: _c, help: _h, policyPath: _p, apiUrl, token, tokenEnv, requireCache, ...rest } = args;
  const hosted = hostedOptions(args, env);
  const plan = await planGates({
    ...rest,
    cwd: repo,
    packs,
    checkFilter: checks,
    env,
    ...hosted !== undefined ? { hosted } : {},
    ...files !== undefined ? { changedFiles: files } : {},
    ...policyPath !== undefined ? { policyPath } : {}
  });
  for (const warning of plan.warnings)
    io.stderr(`warning: ${warning}`);
  if (githubStepSummary)
    appendFileSync(resolve16(cwd, githubStepSummary), summary(plan), "utf8");
  if (githubOutput) {
    const ids = (keep) => JSON.stringify(plan.checks.filter(keep).map((c) => c.check_id));
    const outputs = [
      `run-matrix=${matrix(plan)}`,
      `run-count=${plan.checks.filter((c) => c.decision === "run").length}`,
      `skipped-checks=${ids((c) => c.decision === "skip")}`,
      `sampled-checks=${ids((c) => c.sampled)}`,
      `plan-sha=${plan.plan_sha}`
    ];
    appendFileSync(resolve16(cwd, githubOutput), `${outputs.join(`
`)}
`, "utf8");
  }
  io.stdout(format === "json" ? JSON.stringify(plan, null, 2) : format === "github-matrix" ? matrix(plan) : text(plan, explain));
  if (format === "github-matrix" && explain)
    io.stderr(text(plan, true));
  return 0;
}

// src/cli/sign.ts
import { readFileSync as readFileSync14 } from "node:fs";
import { resolve as resolve17 } from "node:path";

// src/runner/github-oidc.ts
var TOKEN_TIMEOUT_MS = 20000;
var TOKEN_REPLY_MAX_BYTES = 64 * 1024;
async function requestGithubOidcToken(audience, env = process.env) {
  const refuse = (detail) => new GatesError("oidc_token_unavailable", detail);
  const { ACTIONS_ID_TOKEN_REQUEST_URL: rawUrl, ACTIONS_ID_TOKEN_REQUEST_TOKEN: bearer } = env;
  if (!rawUrl || !bearer)
    throw refuse("The job has no OIDC access: give it the id-token: write permission");
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw refuse("The runner's token URL is malformed");
  }
  const loopback = url.hostname === "127.0.0.1" || url.hostname === "localhost";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback))
    throw refuse("The runner's token URL is not https");
  url.searchParams.set("audience", audience);
  const exchange = HeraHttp.requestBytes({
    url: url.toString(),
    headers: { authorization: `Bearer ${bearer}`, accept: "application/json" },
    redirect: "refuse",
    timeoutMs: TOKEN_TIMEOUT_MS,
    maxBytes: TOKEN_REPLY_MAX_BYTES
  }).pipe(map4((res) => res.status === 200 ? new TextDecoder().decode(res.bytes) : ""));
  const body = await runPromise2(exchange).catch(() => "");
  let token;
  try {
    token = JSON.parse(body)?.value;
  } catch {
    token = undefined;
  }
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_JWS_LENGTH)
    throw refuse("The runner returned no usable OIDC token");
  return token;
}
async function githubOidcSigner(key, env = process.env) {
  return oidcSigner(key, await requestGithubOidcToken(await jwkThumbprintUri(key.jwk), env));
}

// src/cli/sign.ts
var EPHEMERAL = "ephemeral";
function readJson3(path, what) {
  try {
    return JSON.parse(readFileSync14(path, "utf8"));
  } catch {
    throw new GatesError("invalid_arguments", `Cannot read ${what} as JSON: ${path}`);
  }
}
async function loadSigner(options, cwd, env) {
  const key = options.keyPath === EPHEMERAL ? await createSigningKey() : await importSigningKey(readJson3(resolve17(cwd, options.keyPath), "--sign-key"));
  if (options.proofPath !== undefined) {
    const proof = readJson3(resolve17(cwd, options.proofPath), "--sign-proof");
    const signer = await mandateSigner(key, proof, options.tier !== undefined ? { tier: options.tier } : {});
    return async () => signer;
  }
  if (!env.ACTIONS_ID_TOKEN_REQUEST_URL) {
    throw new GatesError("oidc_token_unavailable", "Signing needs --sign-proof, or a GitHub Actions job with id-token: write");
  }
  return () => githubOidcSigner(key, env);
}

// src/cli/verify.ts
import { existsSync as existsSync15, readFileSync as readFileSync15 } from "node:fs";
async function verifySignedBundle(bundle) {
  if (!Array.isArray(bundle.attestations))
    return { ok: false, count: 0, detail: "Bundle attestations must be an array" };
  const count = bundle.attestations.length;
  for (const record of bundle.attestations) {
    const parsed = await parseAttestationV3(record);
    if (!parsed.ok)
      return { ok: false, count, detail: parsed.detail };
  }
  if ((await buildAttestationBundleV3(bundle.attestations)).bundle_sha !== bundle.bundle_sha) {
    return { ok: false, count, detail: "bundle_sha does not match canonical bundle digest" };
  }
  return { ok: true, count, detail: `Verified bundle digests, not signers (${count} signed attestation(s), sha=${bundle.bundle_sha.slice(0, 12)})` };
}
async function verifyAttestationFile(filePath) {
  if (!existsSync15(filePath)) {
    return { ok: false, count: 0, detail: `File not found: ${filePath}` };
  }
  let raw;
  try {
    raw = JSON.parse(readFileSync15(filePath, "utf8"));
  } catch {
    return { ok: false, count: 0, detail: "Invalid JSON document" };
  }
  const schema = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw.schema : undefined;
  if (schema === GATE_ATTESTATION_BUNDLE_V3_SCHEMA)
    return verifySignedBundle(raw);
  if (schema === GATE_ATTESTATION_BUNDLE_SCHEMA) {
    const bundle = raw;
    if (!Array.isArray(bundle.attestations))
      return { ok: false, count: 0, detail: "Bundle attestations must be an array" };
    for (const att of bundle.attestations) {
      const check = await verifyAttestationIntegrity(att);
      if (!check.ok)
        return { ok: false, count: bundle.attestations.length, detail: `${att.check_id ?? "unknown"}: ${check.detail}` };
    }
    const recomputed = await buildAttestationBundle({
      subject_sha: bundle.subject_sha,
      ...bundle.policy_sha !== undefined ? { policy_sha: bundle.policy_sha } : {},
      attestations: bundle.attestations
    });
    if (recomputed.bundle_sha !== bundle.bundle_sha) {
      return { ok: false, count: bundle.attestations.length, detail: "bundle_sha does not match canonical bundle digest" };
    }
    return { ok: true, count: bundle.attestations.length, detail: `Verified bundle (${bundle.attestations.length} attestation(s), sha=${bundle.bundle_sha.slice(0, 12)})` };
  }
  const single = await verifyAttestationIntegrity(raw);
  if (!single.ok)
    return { ok: false, count: 1, detail: single.detail };
  return { ok: true, count: 1, detail: `Verified gate-attestation@2 (sha=${single.attestation_sha.slice(0, 12)})` };
}

// src/cli/format.ts
var CLI_VERSION = "2.0.0";
var CLI_HELP_TEXT = `gates (v${CLI_VERSION}) — Zero-SaaS Composable Gates v2 CLI

Usage:
  gates <command> [options]

Commands:
  eval                 Evaluate check packs and/or gates.yaml policy and emit gate-attestation@2
  plan                 Report which checks a run would skip or run, without running them
  packs                List built-in check packs and their checks
  verify-attestation   Verify content-addressed digests on a gate-attestation@2 JSON file

Global options:
  --help, -h           Show help
  --version, -v, -V    Show CLI version`;
var EVAL_HELP_TEXT = `Usage: gates eval [options]

Options:
  --pack <ref>                 Built-in pack (e.g. launch-readiness@1) or local check-pack@1 file (repeatable)
  --policy <file>              Path to gates-policy@2 YAML/JSON file (default: gates.yaml when present)
  --cwd <dir>                  Repository directory to evaluate (default: current directory)
  --check <id>                 Filter evaluation to specific check ID(s) (repeatable)
  --base <ref>                 Git base ref: its policy and packs judge the change, and path rules match the diff from it
  --head <ref>                 Git head ref (default: HEAD)
  --file <path>                Explicit changed file path for rule matching (repeatable)
  --label <name>               Pull request label(s), comma-separated or repeatable
  --surface <name>             Surface tag(s), comma-separated or repeatable
  --actor <name>               Actor identity recorded in attestations
  --onboarding-url <url>       URL for launch-readiness/zero-flag-onboarding HTTP smoke probe
  --mandate-proof <file>       Path to mandate-proof@1 or MandateStamp JSON file
  --waiver-proof <file>        Path to a Mandate waiving one failed check (needs --base)
  --issue <key>                Issue key for stored gate-receipt checks (defaults to PR/branch key)
  --receipts <path>            Local JSON file or directory of stored gate receipts
  --receipt-store <url>        Base URL of a gates-contract/v1 receipt store (reads bearer from env)
  --out <file>                 Write canonical gate-attestation@2 JSON bundle to file
  --pr-comment <file>          Write Markdown summary table + linear:extension v1 block to file
  --linear-extension           Append linear:extension v1 HTML comment block to text/github/summary output
  --agent <name>               Agent ID (claude|codex|linear|pi|opencode or custom) for onBehalfOf attribution
  --model <name>               Model identifier (<= 200 chars) for onBehalfOf attribution (requires --agent)
  --format <text|json|github|pr-comment>  Output format (default: text)
  --json                       Shorthand for --format json
  --github-step-summary <path> Append Markdown summary table to GitHub Actions step summary
  --github-output <path>       Write verdict, attestations_path, attestations_sha, and pr_comment_path outputs
  --skip-attested <path>       Skip checks a signed record covers (needs --base and accept_attestation)
  --sign-key <file|ephemeral>  Sign shell checks with inputs; --out then holds gate-attestation-bundle@3
  --sign-proof <file>          mandate-proof@1 delegating to the key (default: GitHub Actions OIDC)
  --sign-tier <tier-b|tier-c>  Tier the Mandate grants (default: tier-c)
${HOSTED_HELP_TEXT}
  --help, -h                   Show eval help`;
var PACKS_HELP_TEXT = `Usage: gates packs [--json] [--help]

List all built-in check packs and their check definitions.`;
var VERIFY_HELP_TEXT = `Usage: gates verify-attestation <file> [--json] [--help]

Recompute and verify evidence_sha, attestation_sha, and bundle_sha on a gate-attestation@2 or @3 file.
Signers are not verified here: gates eval --skip-attested does that against pinned keys.`;
function formatBundleText(bundle) {
  const lines = [
    `gates eval: ${bundle.verdict.toUpperCase()} (${bundle.attestations.length} check(s), subject=${bundle.subject_sha.slice(0, 12)}, bundle=${bundle.bundle_sha.slice(0, 12)})`
  ];
  for (const att of bundle.attestations) {
    const tag = att.verdict === "pass" ? "PASS" : att.verdict === "waived" ? "WAIVED" : "FAIL";
    lines.push(`  [${tag}] ${att.check_id} (${att.pack}) — ${att.evidence.summary}`);
    for (const d of att.evidence.diagnostics ?? []) {
      const loc = d.path !== undefined ? `${d.path}${d.line !== undefined ? `:${d.line}` : ""}: ` : "";
      lines.push(`         - [${d.code}] ${loc}${d.message}`);
    }
  }
  return lines.join(`
`);
}
function formatBundleGithubAnnotations(bundle) {
  const lines = [formatBundleText(bundle)];
  for (const att of bundle.attestations) {
    if (att.verdict !== "fail")
      continue;
    const diags = att.evidence.diagnostics ?? [];
    if (diags.length === 0) {
      lines.push(`::error title=${att.check_id}::${att.evidence.summary}`);
      continue;
    }
    for (const d of diags) {
      const props = [`title=${att.check_id}`];
      if (d.path !== undefined)
        props.push(`file=${d.path}`);
      if (d.line !== undefined)
        props.push(`line=${d.line}`);
      lines.push(`::error ${props.join(",")}::[${d.code}] ${d.message}`);
    }
  }
  return lines.join(`
`);
}
function formatGithubStepSummary(bundle) {
  const lines = [
    `## Composable Gates v2 — ${bundle.verdict === "pass" ? "PASS" : "FAIL"}`,
    "",
    `- Subject: \`${bundle.subject_sha.slice(0, 12)}\``,
    `- Bundle SHA: \`${bundle.bundle_sha.slice(0, 12)}\``,
    ...bundle.policy_sha !== undefined ? [`- Policy SHA: \`${bundle.policy_sha.slice(0, 12)}\``] : [],
    "",
    "| Check | Pack | Verdict | Summary | Attestation SHA |",
    "|---|---|---|---|---|"
  ];
  for (const att of bundle.attestations) {
    const summary = att.evidence.summary.replaceAll("|", "\\|").replaceAll(`
`, " ");
    lines.push(`| \`${att.check_id}\` | \`${att.pack}\` | **${att.verdict}** | ${summary} | \`${att.attestation_sha.slice(0, 12)}\` |`);
  }
  lines.push("");
  return lines.join(`
`);
}
function buildLinearExtensionFromBundle(bundle, options) {
  if (options?.model !== undefined && options.agent === undefined) {
    throw new GatesError("invalid_arguments", "model requires agent for linear:extension onBehalfOf attribution");
  }
  const plugins = [];
  if (options?.agent !== undefined) {
    plugins.push({
      plugin: "onBehalfOf",
      agent: options.agent,
      ...options.model !== undefined ? { model: options.model } : {}
    });
  }
  plugins.push(attestationsToRiskScore(bundle, {
    ...options?.override !== undefined ? { override: options.override } : {},
    ...options?.sha !== undefined ? { sha: options.sha } : {},
    ...options?.userImpact !== undefined ? { userImpact: options.userImpact } : {}
  }));
  return validateLinearExtension({
    version: LINEAR_EXTENSION_VERSION,
    ...options?.visible !== undefined ? { visible: options.visible } : {},
    plugins
  });
}
function formatGithubPrComment(bundle, options) {
  const summary = formatGithubStepSummary(bundle);
  const extension = formatLinearExtension(buildLinearExtensionFromBundle(bundle, options));
  return `${summary}
${extension}
`;
}
function formatPacksText(packs) {
  const lines = [];
  for (const pack of packs) {
    lines.push(`${pack.pack}${pack.description ? ` — ${pack.description}` : ""}`);
    for (const check of pack.checks) {
      lines.push(`  - ${check.id} (${check.kind})${check.description ? `: ${check.description}` : ""}`);
    }
  }
  return lines.join(`
`);
}
function formatCliError(error, asJson) {
  const safe = toSafeErrorSummary(error);
  if (asJson)
    return JSON.stringify({ error: safe }, null, 2);
  return `error [${safe.code}]: ${safe.message}`;
}

// src/cli/main.ts
var DEFAULT_IO = {
  stdout: (line) => process.stdout.write(`${line}
`),
  stderr: (line) => process.stderr.write(`${line}
`)
};
async function runCli(argv, io = DEFAULT_IO) {
  const jsonMode = argv.includes("--json") || argv.includes("--format=json");
  const cwd = io.cwd ?? process.cwd();
  const env = io.env ?? process.env;
  try {
    const parsed = parseGatesArgs(argv, cwd);
    if (parsed.command === "help") {
      io.stdout(CLI_HELP_TEXT);
      return 0;
    }
    if (parsed.command === "version") {
      io.stdout(`gates ${CLI_VERSION}`);
      return 0;
    }
    if (parsed.command === "packs") {
      if (parsed.help) {
        io.stdout(PACKS_HELP_TEXT);
        return 0;
      }
      const packs = listBuiltinPacks();
      io.stdout(parsed.json ? JSON.stringify(packs, null, 2) : formatPacksText(packs));
      return 0;
    }
    if (parsed.command === "verify-attestation") {
      if (parsed.help) {
        io.stdout(VERIFY_HELP_TEXT);
        return 0;
      }
      if (parsed.file === undefined) {
        throw new GatesError("invalid_arguments", "verify-attestation requires <file>");
      }
      const result = await verifyAttestationFile(resolve18(cwd, parsed.file));
      io.stdout(parsed.json ? JSON.stringify(result, null, 2) : `${result.ok ? "PASS" : "FAIL"}  ${result.detail}`);
      return result.ok ? 0 : 1;
    }
    if (parsed.command === "plan") {
      if (parsed.help) {
        io.stdout(PLAN_HELP_TEXT);
        return 0;
      }
      return await runPlan(parsed, io, cwd, env);
    }
    if (parsed.help) {
      io.stdout(EVAL_HELP_TEXT);
      return 0;
    }
    let policyPath = parsed.policyPath;
    if (policyPath === undefined && parsed.packs.length === 0) {
      const defaultPolicy = resolve18(parsed.cwd, "gates.yaml");
      if (existsSync16(defaultPolicy))
        policyPath = "gates.yaml";
    }
    const hosted = hostedOptions(parsed, env);
    const signer = parsed.signKey !== undefined ? await loadSigner({
      keyPath: parsed.signKey,
      ...parsed.signProof !== undefined ? { proofPath: parsed.signProof } : {},
      ...parsed.signTier !== undefined ? { tier: parsed.signTier } : {}
    }, cwd, env) : undefined;
    const { bundle, signed, mismatches, warnings } = await runGates({
      cwd: parsed.cwd,
      packs: parsed.packs,
      checkFilter: parsed.checks,
      labels: parsed.labels,
      surfaces: parsed.surfaces,
      env,
      ...policyPath !== undefined ? { policyPath } : {},
      ...parsed.baseRef !== undefined ? { baseRef: parsed.baseRef } : {},
      ...parsed.headRef !== undefined ? { headRef: parsed.headRef } : {},
      ...parsed.files !== undefined ? { changedFiles: parsed.files } : {},
      ...parsed.actor !== undefined ? { actor: parsed.actor } : {},
      ...parsed.onboardingUrl !== undefined ? { onboardingUrl: parsed.onboardingUrl } : {},
      ...parsed.mandateProofPath !== undefined ? { mandateProofPath: parsed.mandateProofPath } : {},
      ...parsed.waiverProofPath !== undefined ? { waiverProofPath: parsed.waiverProofPath } : {},
      ...parsed.issue !== undefined ? { issue: parsed.issue } : {},
      ...parsed.receiptsPath !== undefined ? { receiptsPath: parsed.receiptsPath } : {},
      ...parsed.receiptStoreUrl !== undefined ? { receiptStoreUrl: parsed.receiptStoreUrl } : {},
      ...parsed.skipAttested !== undefined ? { skipAttested: parsed.skipAttested } : {},
      ...signer !== undefined ? { signer } : {},
      ...hosted !== undefined ? { hosted } : {}
    });
    for (const warning of warnings)
      io.stderr(`warning: ${warning}`);
    for (const checkId of mismatches) {
      const line = `::error title=gates.attestation_audit_mismatch@1::attestation_audit_mismatch: ${checkId} did not pass, but a signed record says it did`;
      if (parsed.format === "github")
        io.stdout(line);
      else
        io.stderr(line);
    }
    const needsLinearExt = Boolean(parsed.linearExtension) || parsed.prCommentPath !== undefined || parsed.format === "pr-comment" || parsed.agent !== undefined;
    const linearOpts = {
      ...parsed.agent !== undefined ? { agent: parsed.agent } : {},
      ...parsed.model !== undefined ? { model: parsed.model } : {}
    };
    const extensionBlock = needsLinearExt ? formatLinearExtension(buildLinearExtensionFromBundle(bundle, linearOpts)) : undefined;
    const prCommentBody = needsLinearExt ? formatGithubPrComment(bundle, linearOpts) : undefined;
    const jsonText = `${JSON.stringify(bundle, null, 2)}
`;
    const written = signer !== undefined ? await buildAttestationBundleV3(signed) : bundle;
    if (signer !== undefined && signed.length === 0)
      io.stderr("warning: nothing was signed: no shell check with inputs ran");
    if (parsed.outPath !== undefined) {
      const absOut = resolve18(cwd, parsed.outPath);
      mkdirSync2(dirname2(absOut), { recursive: true });
      writeFileSync2(absOut, `${JSON.stringify(written, null, 2)}
`, "utf8");
    }
    if (parsed.prCommentPath !== undefined && prCommentBody !== undefined) {
      const absComment = resolve18(cwd, parsed.prCommentPath);
      mkdirSync2(dirname2(absComment), { recursive: true });
      writeFileSync2(absComment, prCommentBody, "utf8");
    }
    if (parsed.githubStepSummary !== undefined && parsed.githubStepSummary.length > 0) {
      const summaryText = parsed.linearExtension && prCommentBody !== undefined ? prCommentBody : formatGithubStepSummary(bundle);
      appendFileSync2(parsed.githubStepSummary, summaryText, "utf8");
    }
    if (parsed.githubOutput !== undefined && parsed.githubOutput.length > 0) {
      const lines = [
        `verdict=${bundle.verdict}`,
        `attestations_sha=${written.bundle_sha}`,
        `attestations_path=${parsed.outPath ?? ""}`,
        `pr_comment_path=${parsed.prCommentPath ?? ""}`
      ];
      appendFileSync2(parsed.githubOutput, `${lines.join(`
`)}
`, "utf8");
    }
    if (parsed.format === "json") {
      io.stdout(jsonText.trimEnd());
    } else if (parsed.format === "pr-comment") {
      io.stdout(prCommentBody.trimEnd());
    } else if (parsed.format === "github") {
      const text = formatBundleGithubAnnotations(bundle);
      io.stdout(parsed.linearExtension && extensionBlock !== undefined ? `${text}
${extensionBlock}` : text);
    } else {
      const text = formatBundleText(bundle);
      io.stdout(parsed.linearExtension && extensionBlock !== undefined ? `${text}
${extensionBlock}` : text);
    }
    return bundle.verdict === "pass" ? 0 : 1;
  } catch (err) {
    io.stderr(formatCliError(err, jsonMode));
    return isGatesError(err) ? err.exitCode : 1;
  }
}

// bin/gates.ts
var code = await runCli(process.argv.slice(2));
process.exitCode = code;
