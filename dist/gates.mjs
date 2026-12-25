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
  var BREAK = Symbol("break visit");
  var SKIP = Symbol("skip children");
  var REMOVE = Symbol("remove node");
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
      tagObj = value instanceof Map ? schema[identity.MAP] : (Symbol.iterator in Object(value)) ? schema[identity.SEQ] : schema[identity.MAP];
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
  var stringify = (cst) => ("type" in cst) ? stringifyToken(cst) : stringifyItem(cst);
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
  var BREAK = Symbol("break visit");
  var SKIP = Symbol("skip children");
  var REMOVE = Symbol("remove item");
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
  var isCollection = (token) => !!token && ("items" in token);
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
import { appendFileSync, existsSync as existsSync12, mkdirSync as mkdirSync2, readFileSync as readFileSync10, writeFileSync as writeFileSync2 } from "node:fs";
import { dirname, resolve as resolve12 } from "node:path";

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
function isRecord2(v) {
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
  if (!isRecord2(raw))
    invalid(`${ctx} must be an object`);
  assertAllowedKeys(raw, RISK_AREA_KEYS, ctx);
  const name = parseTrimmedString(raw.name, `${ctx}.name`, MAX_AREA_NAME_LEN, true);
  const level = parseRiskLevel(raw.level, `${ctx}.level`);
  const explanation = raw.explanation !== undefined ? parseTrimmedString(raw.explanation, `${ctx}.explanation`, MAX_EXPLANATION_LEN, false) : undefined;
  return { name, level, ...explanation !== undefined ? { explanation } : {} };
}
function validatePlugin(raw, index) {
  const ctx = `plugins[${index}]`;
  if (!isRecord2(raw))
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
  if (!isRecord2(raw))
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
import { existsSync as existsSync6, readFileSync as readFileSync4 } from "node:fs";
import { resolve as resolve4 } from "node:path";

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

// src/core/receipt-config.ts
var GATE_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var ISSUE_KEY_RE = /^[A-Z][A-Z0-9]*-[0-9]+$/;
var REF_KEY_RE = /(?:^|\/)([a-z]{2,5}-[0-9]+)(?:-|$)/i;
var TITLE_KEY_RE = /\b([A-Z]{2,5}-[0-9]+)\b/;
var isRecord3 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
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
  if (!isRecord3(raw))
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
var isRecord4 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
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
  if (!isRecord4(v))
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
  if (!isRecord4(raw))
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
  switch (raw.kind) {
    case "shell": {
      const command = optStringArray(raw, "command", ctx);
      const run = optString(raw, "run", ctx);
      if (command === undefined === (run === undefined)) {
        throw new GatesError("pack_invalid", `${ctx} (shell) must specify exactly one of command or run`);
      }
      const cwd = optString(raw, "cwd", ctx);
      const env_allowlist = optStringArray(raw, "env_allowlist", ctx);
      return {
        ...base,
        kind: "shell",
        ...command !== undefined ? { command } : {},
        ...run !== undefined ? { run } : {},
        ...cwd !== undefined ? { cwd } : {},
        ...env_allowlist !== undefined ? { env_allowlist } : {}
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
      const defaults = raw.defaults !== undefined && isRecord4(raw.defaults) ? raw.defaults : undefined;
      return { ...base, kind: "builtin", handler, ...defaults !== undefined ? { defaults } : {} };
    }
    default:
      throw new GatesError("pack_invalid", `${ctx}.kind must be shell, ast-grep, http-probe, mandate-verify, receipt-verify, or builtin`);
  }
}
function validateCheckPack(raw) {
  if (!isRecord4(raw))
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

// src/packs/launch-readiness/clean-room.ts
import { existsSync as existsSync3, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as join3 } from "node:path";

// src/runner/exec.ts
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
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
    maxBuffer: 8 * 1024 * 1024,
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
  if (!existsSync(dir))
    return acc;
  for (const entry of readdirSync(dir)) {
    if (entry === ".git" || entry === "node_modules" || entry === ".scratch" || entry === ".gates-tmp")
      continue;
    const full = join(dir, entry);
    const st = statSync(full, { throwIfNoEntry: false });
    if (st === undefined)
      continue;
    if (st.isDirectory())
      walkWorkspaceFiles(root, full, acc);
    else if (st.isFile())
      acc.push(relative(root, full).replaceAll("\\", "/"));
  }
  return acc;
}
async function resolveGitContext(options) {
  const head = runCommand(["git", "rev-parse", "HEAD"], { cwd: options.cwd, env: options.env, timeoutMs: 1e4 });
  const isGitRepo = head.status === 0 && /^[0-9a-f]{40}$/.test(head.stdout.trim());
  let branch;
  let changedFiles;
  let subjectSha;
  let diffFailed = false;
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
      const diff = runCommand(["git", "diff", "--name-only", "--no-renames", "-z", `${options.baseRef}...${target}`], {
        cwd: options.cwd,
        env: options.env,
        timeoutMs: 15000,
        raw: true
      });
      diffFailed = diff.status !== 0;
      changedFiles = !diffFailed ? diff.stdout.split("\x00").filter(Boolean) : [];
    } else {
      const ls = runCommand(["git", "ls-files"], { cwd: options.cwd, env: options.env, timeoutMs: 15000 });
      changedFiles = ls.status === 0 ? ls.stdout.split(`
`).filter(Boolean) : [];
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
    diffFailed,
    actor
  };
}

// src/packs/launch-readiness/package-discovery.ts
import { existsSync as existsSync2, readdirSync as readdirSync2, readFileSync, statSync as statSync2 } from "node:fs";
import { basename, join as join2, resolve } from "node:path";
var isRecord5 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseBins(raw) {
  const bins = {};
  if (typeof raw.bin === "string" && raw.bin.length > 0 && typeof raw.name === "string") {
    const shortName = raw.name.includes("/") ? raw.name.split("/").pop() : raw.name;
    bins[shortName] = raw.bin;
  } else if (isRecord5(raw.bin)) {
    for (const [k, v] of Object.entries(raw.bin)) {
      if (typeof v === "string" && v.length > 0)
        bins[k] = v;
    }
  }
  return bins;
}
function readPackageAt(dir) {
  const pkgPath = join2(dir, "package.json");
  if (!existsSync2(pkgPath))
    return null;
  let raw;
  try {
    raw = JSON.parse(readFileSync(pkgPath, "utf8"));
  } catch {
    return null;
  }
  if (!isRecord5(raw) || typeof raw.name !== "string")
    return null;
  const deps = {};
  if (isRecord5(raw.dependencies)) {
    for (const [k, v] of Object.entries(raw.dependencies)) {
      if (typeof v === "string")
        deps[k] = v;
    }
  }
  const engines = {};
  if (isRecord5(raw.engines)) {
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
  const patterns = Array.isArray(workspaces) ? workspaces.filter((x) => typeof x === "string") : isRecord5(workspaces) && Array.isArray(workspaces.packages) ? workspaces.packages.filter((x) => typeof x === "string") : [];
  const dirs = [];
  for (const pat of patterns) {
    if (pat.endsWith("/*")) {
      const parent = resolve(rootDir, pat.slice(0, -2));
      if (!existsSync2(parent))
        continue;
      for (const entry of readdirSync2(parent).sort()) {
        const child = join2(parent, entry);
        if (statSync2(child, { throwIfNoEntry: false })?.isDirectory())
          dirs.push(child);
      }
    } else {
      const target = resolve(rootDir, pat);
      if (statSync2(target, { throwIfNoEntry: false })?.isDirectory())
        dirs.push(target);
    }
  }
  return dirs;
}
function discoverPackage(cwd, packageDirOverride) {
  if (packageDirOverride !== undefined && packageDirOverride.length > 0) {
    return readPackageAt(resolve(cwd, packageDirOverride));
  }
  const rootPkgPath = join2(cwd, "package.json");
  if (!existsSync2(rootPkgPath))
    return null;
  let rootRaw;
  try {
    rootRaw = JSON.parse(readFileSync(rootPkgPath, "utf8"));
  } catch {
    return null;
  }
  const rootPkg = readPackageAt(cwd);
  if (rootPkg !== null && rootRaw.private !== true)
    return rootPkg;
  if (rootPkg !== null && Object.keys(rootPkg.bins).length > 0)
    return rootPkg;
  const candidates = workspaceCandidateDirs(cwd, rootRaw.workspaces).map((d) => ({ dir: d, pkg: readPackageAt(d), raw: existsSync2(join2(d, "package.json")) ? JSON.parse(readFileSync(join2(d, "package.json"), "utf8")) : null })).filter((c) => c.pkg !== null && c.raw?.private !== true);
  const withBin = candidates.find((c) => Object.keys(c.pkg.bins).length > 0);
  if (withBin !== undefined)
    return withBin.pkg;
  return candidates[0]?.pkg ?? rootPkg;
}
function resolveBinArgv(binAbsPath) {
  if (!existsSync2(binAbsPath))
    return [binAbsPath];
  const firstLine = readFileSync(binAbsPath, "utf8").split(`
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
    if (!existsSync3(tarballPath)) {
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
import { existsSync as existsSync4, readdirSync as readdirSync3, readFileSync as readFileSync2, statSync as statSync3 } from "node:fs";
import { join as join4, relative as relative2, resolve as resolve2 } from "node:path";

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
    return configured.filter((p) => existsSync4(resolve2(cwd, p)));
  const out = [];
  if (existsSync4(join4(cwd, "README.md")))
    out.push("README.md");
  const docsDir = join4(cwd, "docs");
  const walk = (dir) => {
    if (!existsSync4(dir))
      return;
    for (const entry of readdirSync3(dir).sort()) {
      const full = join4(dir, entry);
      const st = statSync3(full, { throwIfNoEntry: false });
      if (st?.isDirectory())
        walk(full);
      else if (st?.isFile() && entry.endsWith(".md"))
        out.push(relative2(cwd, full).replaceAll("\\", "/"));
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
      const absBin = resolve2(pkg.packageDir, relBin);
      if (!existsSync4(absBin)) {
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
    const content = readFileSync2(resolve2(ctx.cwd, rel), "utf8");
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
import { existsSync as existsSync5, lstatSync, readdirSync as readdirSync4, readFileSync as readFileSync3, realpathSync } from "node:fs";
import { join as join5, relative as relative3, resolve as resolve3 } from "node:path";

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
  String.raw`\bAIza[0-9A-Za-z_-]{35}`,
  String.raw`-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----`
].join("|"), "g");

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
          candidates.push(relative3(cwd, full).replaceAll("\\", "/"));
      }
    };
    walk(cwd);
  }
  const safe = [];
  for (const rel of candidates) {
    const full = resolve3(cwd, rel);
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
    const lines = text.replace(/\r\n/g, `
`).split(`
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
    const full = resolve3(ctx.cwd, rel);
    if (!existsSync5(full))
      continue;
    const buf = readFileSync3(full);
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

// src/runner/http-probe-check.ts
var MAX_RESPONSE_BYTES = 1024 * 1024;
var MAX_REDIRECTS = 5;
var DEFAULT_HTTP_TIMEOUT_MS = 1e4;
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
async function readBoundedText(res, maxBytes) {
  if (res.body === null)
    return { text: "", truncated: false };
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  let truncated = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done)
        break;
      if (value === undefined)
        continue;
      if (total + value.byteLength > maxBytes) {
        chunks.push(value.subarray(0, maxBytes - total));
        total = maxBytes;
        truncated = true;
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return { text: new TextDecoder("utf-8", { fatal: false }).decode(merged), truncated };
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
  const timeoutMs = check.timeout_ms ?? DEFAULT_HTTP_TIMEOUT_MS;
  const method = check.method ?? "GET";
  const initialOrigin = initialUrl.origin;
  let currentUrl = initialUrl;
  let headers = { ...check.headers ?? {} };
  let response;
  let redirects = 0;
  try {
    while (true) {
      response = await fetch(currentUrl.toString(), {
        method,
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (response.status >= 300 && response.status < 400) {
        const loc = response.headers.get("location");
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
  const { text: body, truncated } = await readBoundedText(response, MAX_RESPONSE_BYTES);
  const expectedStatuses = check.expect_status ?? [200];
  const diagnostics = [];
  if (!expectedStatuses.includes(response.status)) {
    diagnostics.push({
      code: "http_probe_failed",
      severity: "error",
      message: `Unexpected HTTP status ${response.status} (expected ${expectedStatuses.join(", ")})`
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

// src/packs/index.ts
var BUILTIN_PACKS = new Map([
  [LAUNCH_READINESS_PACK_ID, LAUNCH_READINESS_PACK]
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
  const filePath = resolve4(cwd, ref);
  if (!existsSync6(filePath)) {
    throw new GatesError("unknown_pack", `Check pack "${ref}" not found in built-in registry or at ${filePath}`);
  }
  const source = readFileSync4(filePath, "utf8");
  return parseCheckPackYaml(source);
}
async function runBuiltinCheck(handler, config, ctx) {
  if (handler.startsWith("launch-readiness/")) {
    return runLaunchReadinessHandler(handler, config, ctx);
  }
  throw new GatesError("unknown_check", `Unknown built-in check handler "${handler}"`);
}

// src/runner/evaluate.ts
import { resolve as resolve11 } from "node:path";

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
          re += "(?:.*/)?";
          i += 3;
        } else {
          re += ".*";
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

// src/core/policy-surfaces.ts
var isRecord6 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isRepoPath = (v) => typeof v === "string" && v.length > 0 && !v.startsWith("/") && !v.includes("\\") && !v.split("/").includes("..");
function validatePolicySurfaces(raw) {
  if (!isRecord6(raw))
    throw new GatesError("policy_invalid", "surfaces must be a map of surface tag -> object");
  const out = {};
  for (const [tag, spec] of Object.entries(raw)) {
    if (!isRecord6(spec) || Object.keys(spec).some((key) => key !== "class_taxonomy") || !isRepoPath(spec.class_taxonomy)) {
      throw new GatesError("policy_invalid", `surfaces["${tag}"] must hold only class_taxonomy, a path inside the repository`);
    }
    out[tag] = { class_taxonomy: spec.class_taxonomy };
  }
  return out;
}

// src/core/policy.ts
var GATES_POLICY_SCHEMA = "gates-policy@2";
var POLICY_MAX_BYTES = 256 * 1024;
var isRecord7 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var RULE_ID_RE = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;
function readStringArray(raw, ctx) {
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== "string" || x.length === 0)) {
    throw new GatesError("policy_invalid", `${ctx} must be an array of non-empty strings`);
  }
  return raw;
}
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
  if (!isRecord7(raw)) {
    throw new GatesError("policy_invalid", `${ctx} must be a string or requirement object`);
  }
  if (typeof raw.check === "string" && CHECK_ID_RE.test(raw.check)) {
    return { kind: "check", check: raw.check };
  }
  if (typeof raw.pack === "string" && PACK_REF_RE.test(raw.pack)) {
    return { kind: "pack", pack: raw.pack };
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
      ...typeof raw.expected_origin === "string" ? { expected_origin: raw.expected_origin } : {}
    };
  }
  throw new GatesError("policy_invalid", `${ctx} requirement object must specify pack, check, mandate, or receipt`);
}
function parseWhen(raw, ctx) {
  if (raw === undefined)
    return { always: true };
  if (!isRecord7(raw))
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
  if (!isRecord7(raw))
    throw new GatesError("policy_invalid", "Policy root must be an object");
  if (raw.schema !== GATES_POLICY_SCHEMA) {
    throw new GatesError("policy_invalid", `Expected schema "${GATES_POLICY_SCHEMA}"`);
  }
  const packs = raw.packs === undefined ? [] : readStringArray(raw.packs, "packs");
  const config = {};
  if (raw.config !== undefined) {
    if (!isRecord7(raw.config))
      throw new GatesError("policy_invalid", "config must be a map of check_id -> object");
    for (const [k, v] of Object.entries(raw.config)) {
      if (!CHECK_ID_RE.test(k) || !isRecord7(v)) {
        throw new GatesError("policy_invalid", `config["${k}"] must key a valid check id to an object`);
      }
      config[k] = v;
    }
  }
  const receipts = raw.receipts !== undefined ? validatePolicyReceiptsConfig(raw.receipts) : undefined;
  const surfaces = raw.surfaces !== undefined ? validatePolicySurfaces(raw.surfaces) : undefined;
  if (!Array.isArray(raw.rules) || raw.rules.length === 0) {
    throw new GatesError("policy_invalid", "rules must be a non-empty array");
  }
  const seenIds = new Set;
  const rules = raw.rules.map((item, idx) => {
    const ctx = `rules[${idx}]`;
    if (!isRecord7(item))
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
    return { id: item.id, when, require: require2 };
  });
  return { schema: GATES_POLICY_SCHEMA, packs, config, ...receipts !== undefined ? { receipts } : {}, ...surfaces !== undefined ? { surfaces } : {}, rules };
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
  const add = (checkId, pack, ruleId, mandate, receipt) => {
    const existing = acc.get(checkId);
    if (existing !== undefined) {
      existing.rules.add(ruleId);
      if (receipt !== undefined) {
        existing.receipt = existing.receipt !== undefined ? mergeReceiptOptions(existing.receipt, receipt) : receipt;
      }
    } else {
      acc.set(checkId, { pack, rules: new Set([ruleId]), ...mandate !== undefined ? { mandate } : {}, ...receipt !== undefined ? { receipt } : {} });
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
          add(check.id, pack.pack, rule.id);
      } else if (req.kind === "check") {
        const ownerPack = checkToPack.get(req.check);
        if (ownerPack === undefined)
          throw new GatesError("unknown_check", `Policy rule "${rule.id}" requires unknown check "${req.check}"`);
        add(req.check, ownerPack, rule.id);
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
    ...entry.receipt !== undefined ? { receipt: entry.receipt } : {}
  }));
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

// src/runner/mandate-check.ts
import { existsSync as existsSync8, readFileSync as readFileSync6 } from "node:fs";
import { resolve as resolve6 } from "node:path";

// src/core/mandate-crypto.ts
var MAX_JWS_LENGTH = 8192;
var isRecord8 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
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
function derToP1363(sig, allowRawP1363 = true) {
  if (allowRawP1363 && sig.length === 64) {
    if (isAllZero(sig.subarray(0, 32)) || isAllZero(sig.subarray(32, 64)))
      return null;
    const copy = new Uint8Array(new ArrayBuffer(64));
    copy.set(sig);
    return copy;
  }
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
function normalizeP256PublicJwk(raw) {
  if (!isRecord8(raw) || raw.kty !== "EC" || raw.crv !== "P-256")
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
  if (!isRecord8(header) || !isRecord8(payload) || typeof header.alg !== "string")
    return null;
  if (header.typ !== undefined && typeof header.typ !== "string")
    return null;
  if (header.kid !== undefined && typeof header.kid !== "string")
    return null;
  return {
    headerSegment,
    payloadSegment,
    header: {
      alg: header.alg,
      ...header.typ !== undefined ? { typ: header.typ } : {},
      ...header.kid !== undefined ? { kid: header.kid } : {}
    },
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
  if (!isRecord8(cd) || cd.type !== "webauthn.get") {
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
  const sigP1363 = rawSig === null ? null : derToP1363(rawSig, true);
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

// src/core/mandate-verify.ts
var MANDATE_OFFLINE_PROOF_VERSION = "mandate-proof@1";
var MANDATE_LINK_TYP = "mandate-link+jws";
var isRecord9 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isNonNegInt = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER;
async function verifyMandateOfflineProof(proof, options = {}) {
  if (!isRecord9(proof) || proof.version !== MANDATE_OFFLINE_PROOF_VERSION) {
    return { ok: false, code: "invalid_format", detail: `Expected version "${MANDATE_OFFLINE_PROOF_VERSION}"` };
  }
  const root = proof.root;
  const linksRaw = proof.links;
  if (!isRecord9(root) || !Array.isArray(linksRaw) || !isRecord9(root.request) || !isRecord9(root.webauthn)) {
    return { ok: false, code: "invalid_structure", detail: "Missing root.request, root.webauthn, or links array" };
  }
  const req = root.request;
  if (typeof req.request_id !== "string" || !isNonNegInt(req.iat) || !isNonNegInt(req.exp) || req.iat > req.exp || !isNonNegInt(req.max_depth) || !isNonNegInt(req.max_uses) || !Array.isArray(req.scopes) || req.scopes.length === 0 || req.scopes.some((s) => typeof s !== "string" || parseMandateScope(s) === null)) {
    return { ok: false, code: "invalid_structure", detail: "Malformed root.request claims" };
  }
  const rootScopes = req.scopes;
  for (const s of rootScopes) {
    const parsed = parseMandateScope(s);
    if (DIRECT_ROOT_ONLY_VERBS.has(parsed.verb) && (req.max_depth !== 0 || linksRaw.length !== 0)) {
      return { ok: false, code: "direct_root_only", detail: `Verb ${parsed.verb} forbids delegation` };
    }
  }
  const wa = root.webauthn;
  if (typeof wa.authenticatorData !== "string" || typeof wa.clientDataJSON !== "string" || typeof wa.signature !== "string") {
    return { ok: false, code: "invalid_structure", detail: "Malformed root.webauthn fields" };
  }
  const rootDigest = await sha256Base64Url(canonicalJson(req));
  const waRes = await verifyWebAuthnAssertion({
    authenticatorData: wa.authenticatorData,
    clientDataJSON: wa.clientDataJSON,
    signature: wa.signature,
    ...typeof wa.rpId === "string" ? { rpId: wa.rpId } : {}
  }, root.public_key_jwk, {
    expectedChallenge: rootDigest,
    ...options.expectedRpId !== undefined ? { expectedRpId: options.expectedRpId } : {},
    ...options.expectedOrigin !== undefined ? { expectedOrigin: options.expectedOrigin } : {}
  });
  if (!waRes.ok)
    return waRes;
  if (linksRaw.length > req.max_depth) {
    return { ok: false, code: "depth_exceeded", detail: "Delegation chain exceeds root max_depth" };
  }
  const digests = [rootDigest];
  let parent = {
    exp: req.exp,
    max_depth: req.max_depth,
    max_uses: req.max_uses,
    scopes: rootScopes,
    cnfJwk: isRecord9(req.cnf) ? req.cnf.jwk : undefined
  };
  let parentDigest = rootDigest;
  for (let i = 0;i < linksRaw.length; i++) {
    if (parent.max_depth === 0)
      return { ok: false, code: "depth_exceeded", detail: "Parent max_depth is 0" };
    if (parent.cnfJwk === undefined)
      return { ok: false, code: "missing_cnf_jwk", detail: "Missing parent cnf.jwk" };
    const jws = await verifyCompactEs256Jws(linksRaw[i], parent.cnfJwk, MANDATE_LINK_TYP);
    if (!jws.ok)
      return jws;
    const lp = jws.payload;
    if (typeof lp.parent_digest !== "string" || !isNonNegInt(lp.iat) || !isNonNegInt(lp.exp) || lp.iat > lp.exp || !isNonNegInt(lp.max_depth) || !isNonNegInt(lp.max_uses) || !Array.isArray(lp.scopes) || lp.scopes.length === 0 || lp.scopes.some((s) => typeof s !== "string" || parseMandateScope(s) === null)) {
      return { ok: false, code: "invalid_structure", detail: `Malformed link[${i}] payload` };
    }
    if (lp.parent_digest !== parentDigest) {
      return { ok: false, code: "chain_link_broken", detail: `link[${i}].parent_digest mismatch` };
    }
    const linkScopes = lp.scopes;
    if (lp.max_depth >= parent.max_depth || lp.exp > parent.exp || lp.max_uses > parent.max_uses) {
      return { ok: false, code: "widened", detail: `link[${i}] widened expiry, depth, or uses` };
    }
    if (!linkScopes.every((child) => findCoveringMandateScope(parent.scopes, child) !== null)) {
      return { ok: false, code: "widened", detail: `link[${i}] widened scopes` };
    }
    const linkDigest = await sha256Base64Url(canonicalJson(lp));
    digests.push(linkDigest);
    parentDigest = linkDigest;
    parent = {
      exp: lp.exp,
      max_depth: lp.max_depth,
      max_uses: lp.max_uses,
      scopes: linkScopes,
      cnfJwk: isRecord9(lp.cnf) ? lp.cnf.jwk : undefined
    };
  }
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(now) || now >= req.exp || now >= parent.exp) {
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
  return { ok: true, rootDigest, chainDigest, depth: linksRaw.length, scopes: parent.scopes, coveredBy };
}
async function verifyMandateStamp(stamp, jwks, options = {}) {
  if (jwks === undefined || jwks === null || !isRecord9(jwks) || !Array.isArray(jwks.keys)) {
    return { verified: false, reason: "jwks_unavailable" };
  }
  if (!isRecord9(stamp) || typeof stamp.id !== "string" || typeof stamp.use_id !== "string" || typeof stamp.root_id !== "string" || typeof stamp.scope !== "string" || typeof stamp.chain_digest !== "string" || typeof stamp.attestation !== "string") {
    return { verified: false, reason: "malformed" };
  }
  const parsed = parseCompactJws(stamp.attestation, 4096);
  if (parsed === null || parsed.header.alg !== "ES256" || !parsed.header.kid) {
    return { verified: false, reason: "malformed" };
  }
  if (parsed.signature.length !== 64)
    return { verified: false, reason: "bad_signature" };
  const entry = jwks.keys.find((k) => isRecord9(k) && k.kid === parsed.header.kid);
  const jwk = entry !== undefined ? normalizeP256PublicJwk(entry) : null;
  const key = jwk !== null ? await importP256VerifyKey(jwk) : null;
  if (key === null)
    return { verified: false, reason: "unknown_key" };
  const jwsRes = await verifyCompactEs256Jws(stamp.attestation, jwk);
  if (!jwsRes.ok)
    return { verified: false, reason: "bad_signature" };
  const p = jwsRes.payload;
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

// src/runner/trust-file.ts
import { existsSync as existsSync7, readFileSync as readFileSync5 } from "node:fs";
import { resolve as resolve5 } from "node:path";
function readTrustFile(path, ctx) {
  const abs = resolve5(ctx.cwd, path);
  const pinned = ctx.trustFiles?.get(path);
  const text = pinned !== undefined ? pinned : existsSync7(abs) ? readFileSync5(abs, "utf8") : null;
  if (text === null)
    return { ok: false, error: `JWKS file not found: ${abs}${pinned === null ? " at the base ref" : ""}` };
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, error: `Invalid JWKS JSON: ${abs}` };
  }
}

// src/runner/mandate-check.ts
var isRecord10 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function loadJsonFromPath(path) {
  if (!existsSync8(path))
    return { ok: false, error: `File not found: ${path}` };
  try {
    return { ok: true, data: JSON.parse(readFileSync6(path, "utf8")) };
  } catch {
    return { ok: false, error: `Invalid JSON in ${path}` };
  }
}
async function runMandateVerifyCheck(check, ctx) {
  let doc;
  const proofPath = check.proof_path ?? ctx.mandateProofPath;
  if (proofPath !== undefined) {
    const loaded = loadJsonFromPath(resolve6(ctx.cwd, proofPath));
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
  if (check.jwks_path !== undefined || isRecord10(doc) && typeof doc.attestation === "string" && doc.version === undefined) {
    const jwksRes = check.jwks_path !== undefined ? readTrustFile(check.jwks_path, ctx) : { ok: true, data: null };
    if (!jwksRes.ok) {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: jwksRes.error,
          diagnostics: [{ code: "mandate_verification_failed", severity: "error", message: jwksRes.error }]
        }
      };
    }
    const stampCheck = await verifyMandateStamp(doc, jwksRes.data, {
      ...check.required_scope !== undefined ? { requiredScope: check.required_scope } : {},
      ...check.expected_org_id !== undefined ? { expectedOrgId: check.expected_org_id } : {},
      ...check.expected_issuer !== undefined ? { expectedIssuer: check.expected_issuer } : {}
    });
    if (!stampCheck.verified) {
      return {
        verdict: "fail",
        evidence: {
          kind: "mandate-verify",
          summary: `MandateStamp rejected (${stampCheck.reason})`,
          diagnostics: [{ code: "mandate_verification_failed", severity: "error", message: `Stamp verification failed: ${stampCheck.reason}` }]
        }
      };
    }
    return {
      verdict: "pass",
      mandateProof: {
        kind: "mandate-stamp@1",
        chain_digest: stampCheck.chain_digest,
        scope: stampCheck.scope,
        kid: stampCheck.kid,
        ...stampCheck.iss !== undefined ? { issuer: stampCheck.iss } : {}
      },
      evidence: {
        kind: "mandate-verify",
        summary: `Verified MandateStamp (kid=${stampCheck.kid})`,
        details: { kind: "mandate-stamp@1", kid: stampCheck.kid, chain_digest: stampCheck.chain_digest }
      }
    };
  }
  const nowOverride = ctx.env.GATES_MANDATE_NOW !== undefined ? Number(ctx.env.GATES_MANDATE_NOW) : undefined;
  const offline = await verifyMandateOfflineProof(doc, {
    ...check.required_scope !== undefined ? { requiredScope: check.required_scope } : {},
    ...check.expected_rp_id !== undefined ? { expectedRpId: check.expected_rp_id } : {},
    ...check.expected_origin !== undefined ? { expectedOrigin: check.expected_origin } : {},
    ...nowOverride !== undefined && Number.isFinite(nowOverride) ? { now: nowOverride } : {}
  });
  if (!offline.ok) {
    return {
      verdict: "fail",
      evidence: {
        kind: "mandate-verify",
        summary: `Mandate proof rejected (${offline.code}): ${offline.detail}`,
        diagnostics: [{ code: "mandate_verification_failed", severity: "error", message: `${offline.code}: ${offline.detail}` }]
      }
    };
  }
  return {
    verdict: "pass",
    mandateProof: {
      kind: MANDATE_OFFLINE_PROOF_VERSION,
      chain_digest: offline.chainDigest,
      root_digest: offline.rootDigest,
      scope: offline.coveredBy ?? offline.scopes[0],
      depth: offline.depth
    },
    evidence: {
      kind: "mandate-verify",
      summary: `Verified ${MANDATE_OFFLINE_PROOF_VERSION} (depth=${offline.depth})`,
      details: { depth: offline.depth, chain_digest: offline.chainDigest, root_digest: offline.rootDigest }
    }
  };
}

// src/runner/receipt-check.ts
import { resolve as resolve7 } from "node:path";

// src/core/receipt.ts
var GATES_CONTRACT_V1 = "gates-contract/v1";
var RECEIPT_FILE_MAX_BYTES = 256 * 1024;
var RECEIPT_LISTING_MAX_BYTES = 8 * 1024 * 1024;
var RECEIPT_MAX_RECORDS = 1000;
var ARTIFACT_COPY_MAX_BYTES = 1024 * 1024;
var SHA256_RE2 = /^[0-9a-f]{64}$/;
var VERDICTS = new Set(["PASS", "AMENDED", "BLOCKING", "SKIPPED"]);
var RECEIPT_SCHEMAS = new Set(["gate-receipt@v1", "gate-receipt@v2", "gate-receipt@v3"]);
var MEDIA_KINDS = new Set(["screenshot", "video"]);
var isRecord11 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseGateReceipt(raw, meta) {
  if (!isRecord11(raw) || typeof raw.schema !== "string" || !RECEIPT_SCHEMAS.has(raw.schema)) {
    return { error: "Expected gate-receipt@v1, gate-receipt@v2, or gate-receipt@v3" };
  }
  const source = meta?.source ?? "file";
  if (raw.mandate !== undefined && (raw.schema !== "gate-receipt@v3" || source === "marker")) {
    return { error: "Forged mandate stamp on non-v3 or marker receipt", forgedMandate: true };
  }
  if (typeof raw.gate !== "string" || !GATE_NAME_RE.test(raw.gate) || typeof raw.issue !== "string" || !ISSUE_KEY_RE.test(raw.issue) || typeof raw.verdict !== "string" || !VERDICTS.has(raw.verdict) || typeof raw.actor !== "string" || raw.actor.length === 0 || typeof raw.recorded_at !== "string" || raw.recorded_at.length === 0 || !isRecord11(raw.artifact) || typeof raw.artifact.sha256 !== "string" || !SHA256_RE2.test(raw.artifact.sha256) || !Array.isArray(raw.evidence)) {
    return { error: "Malformed gate-receipt fields" };
  }
  let artifact_copy;
  if (raw.artifact.copy !== undefined) {
    const c = raw.artifact.copy;
    if (!isRecord11(c) || c.encoding !== "gzip+base64" || typeof c.content !== "string" || typeof c.bytes !== "number" || !Number.isSafeInteger(c.bytes) || c.bytes < 0 || c.bytes > ARTIFACT_COPY_MAX_BYTES) {
      return { error: "Malformed artifact.copy" };
    }
    artifact_copy = { encoding: "gzip+base64", content: c.content, bytes: c.bytes };
  }
  const mandate = isRecord11(raw.mandate) ? raw.mandate : undefined;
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
    has_doctrine: isRecord11(raw.doctrine),
    ...mandate !== undefined ? { mandate } : {},
    ...typeof meta?.record_sha256 === "string" && SHA256_RE2.test(meta.record_sha256) ? { record_sha256: meta.record_sha256 } : {},
    ...typeof meta?.comment_id === "string" && meta.comment_id.length > 0 ? { comment_id: meta.comment_id } : {},
    legacy_receipt
  };
}
function parseReceiptCollection(raw, opts) {
  if (isRecord11(raw) && raw.contract_version === GATES_CONTRACT_V1 && Array.isArray(raw.receipts) && typeof raw.issue === "string") {
    if (opts?.expectedIssue !== undefined && raw.issue !== opts.expectedIssue) {
      return { error: `Receipt store answered issue "${raw.issue}" instead of requested "${opts.expectedIssue}"` };
    }
    if (raw.receipts.length > RECEIPT_MAX_RECORDS)
      return { error: `Receipt listing exceeds ${RECEIPT_MAX_RECORDS}-record cap` };
    const receipts = [];
    let invalidCount = typeof raw.invalid === "number" && Number.isInteger(raw.invalid) && raw.invalid >= 0 ? raw.invalid : 0;
    for (const item of raw.receipts) {
      if (!isRecord11(item) || item.payload === undefined) {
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
    const target = isRecord11(item) && isRecord11(item.payload) ? item.payload : item;
    const src = isRecord11(item) && item.source === "marker" ? "marker" : isRecord11(item) && typeof item.source === "string" && item.source.length > 0 && item.source !== "file" ? "store" : "file";
    const parsed = parseGateReceipt(target, {
      source: src,
      ...isRecord11(item) && typeof item.created_at === "string" ? { created_at: item.created_at } : {},
      ...isRecord11(item) && (typeof item.record_sha256 === "string" || item.record_sha256 === null) ? { record_sha256: item.record_sha256 } : {},
      ...isRecord11(item) && typeof item.comment_id === "string" ? { comment_id: item.comment_id } : {}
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
    if (!isRecord11(item) || typeof item.kind !== "string")
      return { ok: false, detail: `evidence[${i}] is malformed` };
    if (MEDIA_KINDS.has(item.kind)) {
      if (typeof item.asset_url !== "string" || !item.asset_url.startsWith("https://") || typeof item.sha256 !== "string" || !SHA256_RE2.test(item.sha256) || typeof item.bytes !== "number" || !Number.isSafeInteger(item.bytes) || item.bytes < 0) {
        return { ok: false, detail: `evidence[${i}] (${item.kind}) has invalid media fields` };
      }
      continue;
    }
    if (item.kind === "review-report") {
      if (!isRecord11(item.report) || item.report.verdict !== undefined || typeof item.sha256 !== "string" || !SHA256_RE2.test(item.sha256)) {
        return { ok: false, detail: `evidence[${i}] (review-report) has invalid digest or report` };
      }
      continue;
    }
    if (typeof item.content !== "string" || typeof item.sha256 !== "string" || !SHA256_RE2.test(item.sha256)) {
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
import { existsSync as existsSync9, readdirSync as readdirSync5, readFileSync as readFileSync7, statSync as statSync4 } from "node:fs";
import { join as join6 } from "node:path";
import { gunzipSync } from "node:zlib";
var DEFAULT_STORE_TIMEOUT_MS = 20000;
var EVENT_FILE_MAX_BYTES = 256 * 1024;
var isRecord12 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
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
  if (eventPath === undefined || eventPath.length === 0 || !existsSync9(eventPath))
    return null;
  try {
    const st = statSync4(eventPath);
    if (!st.isFile() || st.size > EVENT_FILE_MAX_BYTES)
      return null;
    const raw = JSON.parse(readFileSync7(eventPath, "utf8"));
    if (!isRecord12(raw) || !isRecord12(raw.pull_request))
      return null;
    const pr = raw.pull_request;
    const ref = isRecord12(pr.head) && typeof pr.head.ref === "string" ? pr.head.ref : undefined;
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
  if (!existsSync9(absPath)) {
    return put({ ok: false, code: "receipt_source_missing", detail: `Receipt path not found: ${absPath}` });
  }
  const st = statSync4(absPath);
  const files = st.isDirectory() ? readdirSync5(absPath).filter((f) => f.endsWith(".json")).sort().map((f) => join6(absPath, f)) : st.isFile() ? [absPath] : [];
  if (files.length === 0) {
    return put({ ok: false, code: "receipt_missing", detail: `No JSON receipt files found at ${absPath}` });
  }
  if (files.length > RECEIPT_MAX_RECORDS) {
    return put({ ok: false, code: "receipt_tampered", detail: `Receipt directory exceeds ${RECEIPT_MAX_RECORDS}-file cap` });
  }
  const all = [];
  let invalidCount = 0;
  for (const file of files) {
    const fst = statSync4(file);
    if (fst.size > RECEIPT_FILE_MAX_BYTES) {
      return put({ ok: false, code: "receipt_tampered", detail: `Receipt file exceeds ${RECEIPT_FILE_MAX_BYTES}-byte cap: ${file}` });
    }
    let parsedJson;
    try {
      parsedJson = JSON.parse(readFileSync7(file, "utf8"));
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
async function readBoundedJson(res, maxBytes) {
  if (res.body === null)
    return { ok: false, detail: "Empty response body from receipt store" };
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done)
        break;
      if (value === undefined)
        continue;
      if (total + value.byteLength > maxBytes) {
        await reader.cancel();
        return { ok: false, detail: `Receipt store response exceeded ${maxBytes}-byte cap` };
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  try {
    return { ok: true, data: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(merged)) };
  } catch {
    return { ok: false, detail: "Receipt store returned malformed JSON" };
  }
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
  let res;
  try {
    res = await fetch(endpoint, {
      method: "GET",
      headers: { authorization: `Bearer ${token}`, accept: "application/json, application/problem+json" },
      redirect: "manual",
      signal: AbortSignal.timeout(check.timeout_ms ?? DEFAULT_STORE_TIMEOUT_MS)
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "NetworkError";
    return put({ ok: false, code: "receipt_store_failed", detail: `Receipt store request failed (${name})` });
  }
  if (res.status >= 300 && res.status < 400) {
    return put({
      ok: false,
      code: "receipt_store_failed",
      detail: `Refusing HTTP ${res.status} redirect on authenticated receipt store request`
    });
  }
  if (res.status !== 200) {
    let errCode = `http_${res.status}`;
    const body = await readBoundedJson(res, 64 * 1024);
    if (body.ok && isRecord12(body.data) && typeof body.data.code === "string" && body.data.code.length > 0) {
      errCode = body.data.code;
    }
    return put({ ok: false, code: "receipt_store_failed", detail: `Receipt store refused read (HTTP ${res.status}, ${errCode})` });
  }
  const body = await readBoundedJson(res, RECEIPT_LISTING_MAX_BYTES);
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
function fail(code, summary, message = summary, details) {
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
    return { kind: "file", path: resolve7(ctx.cwd, check.receipt_path) };
  if (check.store_url !== undefined)
    return { kind: "http", storeUrl: check.store_url };
  if (ctx.receiptsPath !== undefined && ctx.receiptStoreUrl !== undefined) {
    return { code: "receipt_source_missing", error: "Cannot specify both --receipts and --receipt-store" };
  }
  if (ctx.receiptsPath !== undefined)
    return { kind: "file", path: resolve7(ctx.cwd, ctx.receiptsPath) };
  if (ctx.receiptStoreUrl !== undefined)
    return { kind: "http", storeUrl: ctx.receiptStoreUrl };
  if (ctx.receiptDefaults?.path !== undefined)
    return { kind: "file", path: resolve7(ctx.cwd, ctx.receiptDefaults.path) };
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
    return fail("receipt_issue_missing", `Could not resolve an issue key for receipt:${check.gate}`, "Supply --issue, policy issue, PR branch/title key, or git branch key", { gate: check.gate });
  }
  const source = resolveSource(check, ctx);
  if ("error" in source)
    return fail(source.code, source.error, source.error, { gate: check.gate, issue });
  const cache = ctx.receiptCache ?? new Map;
  const loaded = source.kind === "file" ? loadLocalReceipts(source.path, cache) : await loadRemoteReceipts(source.storeUrl, issue, check, ctx, cache);
  if (!loaded.ok)
    return fail(loaded.code, loaded.detail, loaded.detail, { gate: check.gate, issue });
  const outcome = await evaluateStoredReceipt(loaded.collection, {
    gate: check.gate,
    issue,
    ...check.allow_skipped !== undefined ? { allowSkipped: check.allow_skipped } : {},
    ...check.require_human_grant !== undefined ? { requireHumanGrant: check.require_human_grant } : {}
  });
  if (!outcome.ok)
    return fail(outcome.code, outcome.summary, outcome.detail, { gate: check.gate, issue });
  const copyErr = await verifyArtifactCopy(outcome.receipt);
  if (copyErr !== null) {
    return fail("receipt_tampered", `Receipt ${check.gate} on ${issue} failed artifact copy verification`, copyErr, {
      gate: check.gate,
      issue
    });
  }
  let mandateProof = outcome.mandateProof;
  const jwksPath = check.jwks_path ?? ctx.receiptDefaults?.jwks_path;
  if (jwksPath !== undefined && outcome.receipt.mandate !== undefined) {
    const jwks = readTrustFile(jwksPath, ctx);
    if (!jwks.ok)
      return fail("mandate_verification_failed", jwks.error, jwks.error, { gate: check.gate, issue });
    const expectedOrgId = check.expected_org_id ?? ctx.receiptDefaults?.expected_org_id;
    const expectedIssuer = check.expected_issuer ?? ctx.receiptDefaults?.expected_issuer;
    const stampCheck = await verifyMandateStamp(outcome.receipt.mandate, jwks.data, {
      ...expectedOrgId !== undefined ? { expectedOrgId } : {},
      ...expectedIssuer !== undefined ? { expectedIssuer } : {}
    });
    if (!stampCheck.verified) {
      return fail("mandate_verification_failed", `Receipt MandateStamp rejected (${stampCheck.reason})`, `Stamp verification failed: ${stampCheck.reason}`, { gate: check.gate, issue });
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
import { existsSync as existsSync10, readFileSync as readFileSync8 } from "node:fs";
import { resolve as resolve8 } from "node:path";
var isRecord13 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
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
  const abs = resolve8(ctx.cwd, path);
  if (!existsSync10(abs))
    return;
  try {
    return JSON.parse(readFileSync8(abs, "utf8"));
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
    return isRecord13(doc) && Array.isArray(doc.keys) ? { keys: doc.keys } : undefined;
  } catch {
    return;
  }
}
async function verifyWaiverProof(doc, requirement, ctx) {
  const jwks = baseKeys(ctx);
  if (jwks === undefined || !isRecord13(doc))
    return;
  for (const workRef of workRefs(ctx)) {
    const requiredScope = `${requirement.act}&work_ref=${workRef}`;
    if (doc.version === MANDATE_OFFLINE_PROOF_VERSION) {
      const root = normalizeP256PublicJwk(isRecord13(doc.root) ? doc.root.public_key_jwk : undefined);
      const pinned = root !== null && jwks.keys.map(normalizeP256PublicJwk).some((key) => key?.x === root.x && key.y === root.y);
      if (!pinned)
        return;
      const now = ctx.env.GATES_MANDATE_NOW !== undefined ? Number(ctx.env.GATES_MANDATE_NOW) : undefined;
      const proof = await verifyMandateOfflineProof(doc, { requiredScope, ...now !== undefined ? { now } : {} });
      if (proof.ok && proof.coveredBy !== null && names(proof.coveredBy, requiredScope) && !(requirement.undelegated && proof.depth > 0)) {
        return { kind: MANDATE_OFFLINE_PROOF_VERSION, chain_digest: proof.chainDigest, root_digest: proof.rootDigest, scope: proof.coveredBy, depth: proof.depth };
      }
      continue;
    }
    const expectedOrgId = ctx.receiptDefaults?.expected_org_id;
    const expectedIssuer = ctx.receiptDefaults?.expected_issuer;
    if (expectedOrgId === undefined)
      return;
    const stamp = await verifyMandateStamp(doc, jwks, { requiredScope, expectedOrgId, ...expectedIssuer !== undefined ? { expectedIssuer } : {} });
    if (stamp.verified && names(stamp.scope, requiredScope) && !(requirement.undelegated && doc.id !== doc.root_id)) {
      return { kind: "mandate-stamp@1", chain_digest: stamp.chain_digest, scope: stamp.scope, kid: stamp.kid, ...stamp.iss !== undefined ? { issuer: stamp.iss } : {} };
    }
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

// src/runner/policy-base.ts
import { existsSync as existsSync11, lstatSync as lstatSync2, readFileSync as readFileSync9, realpathSync as realpathSync2 } from "node:fs";
import { isAbsolute, posix, relative as relative4, resolve as resolve9 } from "node:path";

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
function trustAnchorPaths(policy, packs) {
  const holders = [
    policy.receipts,
    ...policy.rules.flatMap((rule) => rule.require),
    ...packs.flatMap((pack) => pack.checks)
  ];
  const paths = holders.map((h) => h?.jwks_path);
  return [...new Set(paths.filter((p) => p !== undefined))];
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
var namedChecks = (rule) => rule.require.flatMap((req) => req.kind === "pack" ? [req.pack] : req.kind === "check" ? [req.check] : []);
function classifyRequire(base, head, bDef, hDef, emit) {
  const lost = minus(namedChecks(base), namedChecks(head));
  const gained = minus(namedChecks(head), namedChecks(base));
  if (lost.length > 0)
    emit("require", "wider", `removed ${lost.join(", ")}`);
  if (gained.length > 0)
    emit("require", "tighter", `added ${gained.join(", ")}`);
  const mandates = (rule) => rule.require.filter((req) => req.kind === "mandate");
  const [bm, hm] = [mandates(base), mandates(head)];
  if (!same(bm, hm))
    emit("require.mandate", same(bm, hm.slice(0, bm.length)) ? "tighter" : "wider", "mandate requirements changed");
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
var unresolved = (detail) => new GatesError("policy_base_unresolved", `${detail}; fetch full history (fetch-depth: 0) and pass a base ref that exists`);
function gitText(source, args, failure) {
  const res = runCommand(["git", ...args], { cwd: source.cwd, env: source.env, timeoutMs: 15000, raw: true });
  if (res.status !== 0)
    throw unresolved(failure);
  return res.stdout;
}
function resolveCommit(source, ref) {
  return gitText(source, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${ref}^{commit}`], `Cannot resolve git ref "${ref}"`).trim();
}
var worktreeReader = (cwd) => (path) => {
  const stat = lstatSync2(resolve9(cwd, path), { throwIfNoEntry: false });
  if (stat === undefined)
    return { kind: "absent" };
  if (stat.isSymbolicLink())
    return { kind: "symlink" };
  return { kind: "text", text: readFileSync9(resolve9(cwd, path), "utf8") };
};
function commitReader(source, sha, prefix) {
  const seen = new Map;
  const read = (path) => {
    const repoPath = posix.normalize(posix.join(prefix, path));
    const failure = `Cannot read ${path} at ${sha.slice(0, 12)}`;
    const entry = gitText(source, ["ls-tree", "-z", "--full-tree", sha, "--", repoPath], failure).split("\x00")[0];
    if (entry === "")
      return { kind: "absent" };
    const [mode, type, blob] = entry.split(/[ \t]/);
    if (mode === "120000")
      return { kind: "symlink" };
    if (type !== "blob")
      throw unresolved(`${failure}: not a regular file`);
    return { kind: "text", text: gitText(source, ["cat-file", "blob", blob], failure) };
  };
  return (path) => {
    const state = seen.get(path) ?? read(path);
    seen.set(path, state);
    return state;
  };
}
function textAt(read, path, where) {
  const state = read(path);
  if (state.kind !== "text")
    throw unresolved(`${path} at ${where} is ${state.kind === "absent" ? "missing" : "a symlink"}`);
  return state.text;
}
function insideRepo(source, prefix) {
  const abs = resolve9(source.cwd, source.policyPath);
  for (const cwd of [source.cwd, realpathSync2(source.cwd)]) {
    const fromCwd = relative4(cwd, abs).replaceAll("\\", "/");
    if (!isAbsolute(fromCwd) && !posix.normalize(posix.join(prefix, fromCwd)).startsWith(".."))
      return fromCwd;
  }
  return;
}
function loadHead(source) {
  const abs = resolve9(source.cwd, source.policyPath);
  if (!existsSync11(abs))
    throw new GatesError("policy_not_found", `Policy file not found: ${abs}`);
  const policy = parseGatesPolicyYaml(readFileSync9(abs, "utf8"));
  return { policy, packs: policy.packs.map((ref) => loadCheckPack(ref, source.cwd)) };
}
function loadJudgingPolicy(source) {
  const local = () => ({ ...loadHead(source), deltas: [] });
  if (source.baseRef === undefined || source.baseRef.length === 0)
    return local();
  const tip = resolveCommit(source, source.baseRef);
  const target = source.headRef === undefined ? "HEAD" : resolveCommit(source, source.headRef);
  const prefix = gitText(source, ["rev-parse", "--show-prefix"], "Cannot locate the repository root").trim();
  const policyPath = insideRepo(source, prefix);
  if (policyPath === undefined)
    return local();
  const sideAt = (read, where) => {
    const policy = parseGatesPolicyYaml(textAt(read, policyPath, where));
    return { policy, packs: policy.packs.map((ref) => getBuiltinPack(ref) ?? parseCheckPackYaml(textAt(read, ref, where))) };
  };
  const filesAt = (read, paths) => new Map(paths.filter((path) => !isAbsolute(path)).map((path) => [path, read(path)]));
  const readTip = commitReader(source, tip, prefix);
  if (readTip(policyPath).kind === "absent")
    return local();
  const bar = sideAt(readTip, source.baseRef);
  const trustFiles = new Map([...filesAt(readTip, trustAnchorPaths(bar.policy, bar.packs))].map(([path, state]) => [path, state.kind === "text" ? state.text : null]));
  const fork = gitText(source, ["merge-base", tip, target], `No merge-base between ${source.baseRef} and ${source.headRef ?? "HEAD"}`).trim();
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

// src/runner/shell-check.ts
import { resolve as resolve10 } from "node:path";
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
  const cwd = check.cwd !== undefined ? resolve10(ctx.cwd, check.cwd) : ctx.cwd;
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
async function evaluateGates(options) {
  const cwd = resolve11(options.cwd);
  const env = options.env ?? process.env;
  const loadedPacks = new Map;
  const checkDefs = new Map;
  const registerPack = (pack) => {
    loadedPacks.set(pack.pack, pack);
    for (const def of pack.checks) {
      checkDefs.set(def.id, { pack: pack.pack, def });
    }
    return pack;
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
  for (const pack of judging?.packs ?? [])
    registerPack(pack);
  const explicitPacks = [];
  for (const packRef of options.packs ?? []) {
    explicitPacks.push(registerPack(loadCheckPack(packRef, cwd)));
  }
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
  if (policy !== undefined && gitCtx.diffFailed) {
    throw new GatesError("policy_base_unresolved", `Cannot list the files changed since ${options.baseRef}; path rules would match nothing`);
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
  const plan = [...requiredMap.values()].filter((req) => filterSet === undefined || filterSet.has(req.check_id)).sort((a, b) => a.check_id.localeCompare(b.check_id));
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
      result = await runMandateVerifyCheck({
        id: req.check_id,
        kind: "mandate-verify",
        required_scope: req.mandate.scope,
        ...req.mandate.proof_path !== undefined ? { proof_path: req.mandate.proof_path } : {},
        ...req.mandate.proof_env !== undefined ? { proof_env: req.mandate.proof_env } : {},
        ...req.mandate.jwks_path !== undefined ? { jwks_path: req.mandate.jwks_path } : {},
        ...req.mandate.expected_rp_id !== undefined ? { expected_rp_id: req.mandate.expected_rp_id } : {},
        ...req.mandate.expected_origin !== undefined ? { expected_origin: req.mandate.expected_origin } : {}
      }, runCtx);
    } else if (req.receipt !== undefined) {
      const { kind: _ignoredKind, ...receiptFields } = req.receipt;
      result = await runReceiptVerifyCheck({ id: req.check_id, kind: "receipt-verify", ...receiptFields }, runCtx);
    } else {
      const entry = checkDefs.get(req.check_id);
      if (entry === undefined) {
        throw new GatesError("unknown_check", `Check "${req.check_id}" is not registered in any loaded pack`);
      }
      const cfg = policy?.config[req.check_id] ?? {};
      result = await executeCheckDefinition(entry.def, cfg, runCtx);
    }
    if (result.verdict === "fail" && req.pack !== MONOTONE_PACK && options.waiverProofPath !== undefined) {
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
  return buildAttestationBundle({
    subject_sha: gitCtx.subjectSha,
    ...policySha !== undefined ? { policy_sha: policySha } : {},
    attestations
  });
}

// src/cli/args.ts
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
      default:
        throw new GatesError("invalid_arguments", `Unknown flag or positional argument: ${flag}`);
    }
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
    ...githubOutput !== undefined ? { githubOutput } : {}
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

// src/cli/format.ts
var CLI_VERSION = "2.0.0";
var CLI_HELP_TEXT = `gates (v${CLI_VERSION}) — Zero-SaaS Composable Gates v2 CLI

Usage:
  gates <command> [options]

Commands:
  eval                 Evaluate check packs and/or gates.yaml policy and emit gate-attestation@2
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
  --base <ref>                 Git base ref: its policy judges the change, and path rules match the diff from it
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
  --help, -h                   Show eval help`;
var PACKS_HELP_TEXT = `Usage: gates packs [--json] [--help]

List all built-in check packs and their check definitions.`;
var VERIFY_HELP_TEXT = `Usage: gates verify-attestation <file> [--json] [--help]

Recompute and verify evidence_sha, attestation_sha, and bundle_sha on a gate-attestation@2 file.`;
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
async function verifyAttestationFile(filePath) {
  if (!existsSync12(filePath)) {
    return { ok: false, count: 0, detail: `File not found: ${filePath}` };
  }
  let raw;
  try {
    raw = JSON.parse(readFileSync10(filePath, "utf8"));
  } catch {
    return { ok: false, count: 0, detail: "Invalid JSON document" };
  }
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw) && raw.schema === GATE_ATTESTATION_BUNDLE_SCHEMA) {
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
      const result = await verifyAttestationFile(resolve12(cwd, parsed.file));
      io.stdout(parsed.json ? JSON.stringify(result, null, 2) : `${result.ok ? "PASS" : "FAIL"}  ${result.detail}`);
      return result.ok ? 0 : 1;
    }
    if (parsed.help) {
      io.stdout(EVAL_HELP_TEXT);
      return 0;
    }
    let policyPath = parsed.policyPath;
    if (policyPath === undefined && parsed.packs.length === 0) {
      const defaultPolicy = resolve12(parsed.cwd, "gates.yaml");
      if (existsSync12(defaultPolicy))
        policyPath = "gates.yaml";
    }
    const bundle = await evaluateGates({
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
      ...parsed.receiptStoreUrl !== undefined ? { receiptStoreUrl: parsed.receiptStoreUrl } : {}
    });
    const needsLinearExt = Boolean(parsed.linearExtension) || parsed.prCommentPath !== undefined || parsed.format === "pr-comment" || parsed.agent !== undefined;
    const linearOpts = {
      ...parsed.agent !== undefined ? { agent: parsed.agent } : {},
      ...parsed.model !== undefined ? { model: parsed.model } : {}
    };
    const extensionBlock = needsLinearExt ? formatLinearExtension(buildLinearExtensionFromBundle(bundle, linearOpts)) : undefined;
    const prCommentBody = needsLinearExt ? formatGithubPrComment(bundle, linearOpts) : undefined;
    const jsonText = `${JSON.stringify(bundle, null, 2)}
`;
    if (parsed.outPath !== undefined) {
      const absOut = resolve12(cwd, parsed.outPath);
      mkdirSync2(dirname(absOut), { recursive: true });
      writeFileSync2(absOut, jsonText, "utf8");
    }
    if (parsed.prCommentPath !== undefined && prCommentBody !== undefined) {
      const absComment = resolve12(cwd, parsed.prCommentPath);
      mkdirSync2(dirname(absComment), { recursive: true });
      writeFileSync2(absComment, prCommentBody, "utf8");
    }
    if (parsed.githubStepSummary !== undefined && parsed.githubStepSummary.length > 0) {
      const summaryText = parsed.linearExtension && prCommentBody !== undefined ? prCommentBody : formatGithubStepSummary(bundle);
      appendFileSync(parsed.githubStepSummary, summaryText, "utf8");
    }
    if (parsed.githubOutput !== undefined && parsed.githubOutput.length > 0) {
      const lines = [
        `verdict=${bundle.verdict}`,
        `attestations_sha=${bundle.bundle_sha}`,
        `attestations_path=${parsed.outPath ?? ""}`,
        `pr_comment_path=${parsed.prCommentPath ?? ""}`
      ];
      appendFileSync(parsed.githubOutput, `${lines.join(`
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
