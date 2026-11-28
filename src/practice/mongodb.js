/* MongoDB's shell, mongosh, in the Worker of practice.html: `db.products.updateOne(…)` and the rest, over
   documents kept in memory, each call answered at once with what mongosh prints for it.

   practice_mongodb_main() is never called in the page: its source goes into the Worker beside
   practice_worker_main's, which calls it once a case needs a database. mingo matches the filters, sorts,
   projects and applies the update operators; this layer adds what the server does around them, as MongoDB's
   manual describes it: _id and ObjectId, unique indexes, upsert and $setOnInsert, replacements, bulkWrite and
   ordered, and the results of each call. Every call to a collection counts as one round trip to the server.

   A database is made from {$make: "mongodb", collections: {<name>: [documents]}, indexes: {<name>: [{key,
   unique}]}}; a document without an _id gets one, and an _id the database made is left out of what is
   compared, as each run makes its own. */
function practice_mongodb_main()
{
    const MINGO_URL = 'https://cdn.jsdelivr.net/npm/mingo@7.2.7/dist/mingo.min.js';
    const DATABASE_NAME = 'test';
    const UPDATE_OPERATORS = ['$currentDate', '$inc', '$min', '$max', '$mul', '$rename', '$set', '$setOnInsert', '$unset', '$addToSet', '$pop', '$pull', '$push', '$pullAll', '$bit'];

    let object_id_count = 0;

    const state_by_db = new WeakMap();

    class MongoServerError extends Error
    {
        constructor(message, code) {
            super(message);
            this.name = 'MongoServerError';
            this.code = code;
        }
    }

    class MongoInvalidArgumentError extends Error
    {
        constructor(message) {
            super(message);
            this.name = 'MongoInvalidArgumentError';
        }
    }

    class MongoBulkWriteError extends Error
    {
        constructor(write_errors, result) {
            super(write_errors[0].errmsg);
            this.name = 'MongoBulkWriteError';
            this.code = write_errors[0].code;
            this.writeErrors = write_errors;
            this.result = result;
        }
    }

    /* ObjectId() and new ObjectId() alike, as in mongosh; a new one counts up from the start of its case */
    class ObjectIdValue
    {
        constructor(hex) {
            this.hex = hex;
        }
        toString() {
            return this.hex;
        }
        toHexString() {
            return this.hex;
        }
        toJSON() {
            return this.hex;
        }
        equals(other) {
            return (other instanceof ObjectIdValue) && (other.hex === this.hex);
        }
    }

    /* a collection of mongosh: its methods keep mongosh's names, arguments and results */
    class Collection
    {
        constructor(name, state) {
            this.name = name;
            this.state = state;
            this.docs = [];
            this.indexes = [{name: '_id_', key: {_id: 1}, unique: true, entries: new Map()}];
        }
        getName() {
            return this.name;
        }
        insertOne(doc) {
            this.round_trip_count();
            doc_check(doc, 'document');
            return {acknowledged: true, insertedId: this.doc_insert(doc)._id};
        }
        insertMany(docs, options = {}) {
            this.round_trip_count();
            if (!Array.isArray(docs) || (docs.length === 0)) {
                throw new MongoInvalidArgumentError('Invalid BulkOperation, Batch cannot be empty');
            }
            for (const doc of docs) {
                doc_check(doc, 'document');
            }
            const inserted_ids = {};
            const write_errors = [];
            for (let i = 0, end = docs.length; i < end; ++i) {
                try {
                    inserted_ids[i] = this.doc_insert(docs[i])._id;
                }
                catch (error) {
                    write_errors.push(write_error_from(error, i));
                    if (options.ordered !== false) {
                        break;
                    }
                }
            }
            if (write_errors.length > 0) {
                throw new MongoBulkWriteError(write_errors, {insertedCount: Object.keys(inserted_ids).length, insertedIds: inserted_ids});
            }
            return {acknowledged: true, insertedIds: inserted_ids};
        }
        updateOne(filter, update, options = {}) {
            this.round_trip_count();
            update_check(update);
            return update_result_from(this.docs_update(filter, update, options, false));
        }
        updateMany(filter, update, options = {}) {
            this.round_trip_count();
            update_check(update);
            return update_result_from(this.docs_update(filter, update, options, true));
        }
        replaceOne(filter, replacement, options = {}) {
            this.round_trip_count();
            replacement_check(replacement);
            return update_result_from(this.doc_replace(filter, replacement, options));
        }
        deleteOne(filter) {
            this.round_trip_count();
            return {acknowledged: true, deletedCount: this.docs_delete(filter, false)};
        }
        deleteMany(filter) {
            this.round_trip_count();
            return {acknowledged: true, deletedCount: this.docs_delete(filter, true)};
        }
        find(filter = {}, projection) {
            this.round_trip_count();
            return new Cursor(this.docs_match(filter, true), projection);
        }
        findOne(filter = {}, projection) {
            this.round_trip_count();
            const docs = new Cursor(this.docs_match(filter, false), projection).toArray();
            return (docs.length > 0) ? docs[0] : null;
        }
        findOneAndUpdate(filter, update, options = {}) {
            this.round_trip_count();
            update_check(update);
            const outcome = this.docs_update(filter, update, options, false);
            const doc = (options.returnDocument === 'after') ? outcome.after : outcome.before;
            return doc ? new Cursor([doc], options.projection).toArray()[0] : null;
        }
        countDocuments(filter = {}) {
            this.round_trip_count();
            return this.docs_match(filter, true).length;
        }
        estimatedDocumentCount() {
            this.round_trip_count();
            return this.docs.length;
        }
        createIndex(key, options = {}) {
            this.round_trip_count();
            const name = options.name || Object.keys(key).map(v => `${v}_${key[v]}`).join('_');
            if (this.indexes.some(v => v.name === name)) {
                return name;
            }
            const index = {name, key, unique: options.unique === true, entries: new Map()};
            for (const doc of this.docs) {
                index_entry_check(this, index, doc, null);
                index.entries.set(index_key_from(index, doc), doc);
            }
            this.indexes.push(index);
            return name;
        }
        getIndexes() {
            this.round_trip_count();
            return this.indexes.map(index_shown);
        }
        drop() {
            this.round_trip_count();
            this.docs = [];
            for (const index of this.indexes) {
                index.entries.clear();
            }
            return true;
        }
        bulkWrite(operations, options = {}) {
            this.round_trip_count();
            if (!Array.isArray(operations) || (operations.length === 0)) {
                throw new MongoInvalidArgumentError('Invalid BulkOperation, Batch cannot be empty');
            }
            for (const operation of operations) {
                bulk_operation_check(operation);
            }
            const out = {acknowledged: true, insertedCount: 0, insertedIds: {}, matchedCount: 0, modifiedCount: 0, deletedCount: 0, upsertedCount: 0, upsertedIds: {}};
            const write_errors = [];
            for (let i = 0, end = operations.length; i < end; ++i) {
                try {
                    this.bulk_operation_run(operations[i], i, out);
                }
                catch (error) {
                    write_errors.push(write_error_from(error, i));
                    if (options.ordered !== false) {
                        break;
                    }
                }
            }
            if (write_errors.length > 0) {
                throw new MongoBulkWriteError(write_errors, out);
            }
            return out;
        }
        bulk_operation_run(operation, index, result) {
            const kind = Object.keys(operation)[0];
            const spec = operation[kind];
            if (kind === 'insertOne') {
                result.insertedIds[index] = this.doc_insert(spec.document)._id;
                result.insertedCount += 1;
                return;
            }
            if ((kind === 'deleteOne') || (kind === 'deleteMany')) {
                result.deletedCount += this.docs_delete(spec.filter, kind === 'deleteMany');
                return;
            }
            const outcome = (kind === 'replaceOne') ? this.doc_replace(spec.filter, spec.replacement, spec) : this.docs_update(spec.filter, spec.update, spec, kind === 'updateMany');
            result.matchedCount += outcome.matched;
            result.modifiedCount += outcome.modified;
            if (outcome.upserted_id !== null) {
                result.upsertedIds[index] = outcome.upserted_id;
                result.upsertedCount += 1;
            }
        }
        round_trip_count() {
            this.state.round_trips += 1;
        }
        /* the documents the filter matches, in the order they are kept: every one, or the first alone */
        docs_match(filter, is_every) {
            filter_check(filter);
            const query = new self.mingo.Query(filter);
            const out = [];
            for (const doc of this.docs) {
                if (query.test(doc)) {
                    out.push(doc);
                    if (!is_every) {
                        break;
                    }
                }
            }
            return out;
        }
        /* an _id made for a document that has none goes into the document given too, as the driver does */
        doc_insert(doc) {
            if (doc._id === undefined) {
                doc._id = object_id_make(this.state);
            }
            const stored = doc_with_id_first(value_clone(doc));
            this.index_entries_add(stored, null);
            this.docs.push(stored);
            return stored;
        }
        /* updates the documents matched, or with upsert and none matched inserts one made from the filter */
        docs_update(filter, update, options, is_every) {
            update_operators_check(update);
            const matched = this.docs_match(filter, is_every);
            if ((matched.length === 0) && options.upsert) {
                const doc = doc_updated(doc_from_filter(filter), update, true, options.arrayFilters);
                if (doc._id === undefined) {
                    doc._id = object_id_make(this.state);
                }
                const stored = this.doc_insert(doc);
                return {matched: 0, modified: 0, upserted_id: stored._id, before: null, after: value_clone(stored)};
            }
            let modified = 0;
            let first = null;
            for (const doc of matched) {
                const after = doc_updated(value_clone(doc), update, false, options.arrayFilters);
                id_unchanged_check(doc, after);
                if (!is_value_equal(doc, after)) {
                    this.doc_swap(doc, after);
                    modified += 1;
                }
                first = first || {before: value_clone(doc), after: value_clone(after)};
            }
            return {matched: matched.length, modified, upserted_id: null, before: first && first.before, after: first && first.after};
        }
        /* a replacement keeps the _id of the document it replaces; an upsert takes the filter's _id when it has one */
        doc_replace(filter, replacement, options) {
            const matched = this.docs_match(filter, false);
            const doc = value_clone(replacement);
            if ((matched.length === 0) && options.upsert) {
                const filter_id = doc_from_filter(filter)._id;
                if (doc._id === undefined) {
                    doc._id = (filter_id !== undefined) ? filter_id : object_id_make(this.state);
                }
                return {matched: 0, modified: 0, upserted_id: this.doc_insert(doc)._id, before: null, after: null};
            }
            if (matched.length === 0) {
                return {matched: 0, modified: 0, upserted_id: null, before: null, after: null};
            }
            if (doc._id === undefined) {
                doc._id = matched[0]._id;
            }
            const after = doc_with_id_first(doc);
            id_unchanged_check(matched[0], after);
            if (is_value_equal(matched[0], after)) {
                return {matched: 1, modified: 0, upserted_id: null, before: null, after: null};
            }
            this.doc_swap(matched[0], after);
            return {matched: 1, modified: 1, upserted_id: null, before: null, after: null};
        }
        docs_delete(filter, is_every) {
            const matched = new Set(this.docs_match(filter, is_every));
            for (const doc of matched) {
                this.index_entries_remove(doc);
            }
            this.docs = this.docs.filter(v => !matched.has(v));
            return matched.size;
        }
        /* the new version of a document takes the old one's place, unless a unique index refuses it */
        doc_swap(doc, after) {
            this.index_entries_remove(doc);
            try {
                this.index_entries_add(after, doc);
            }
            catch (error) {
                this.index_entries_add(doc, null);
                throw error;
            }
            this.docs[this.docs.indexOf(doc)] = after;
        }
        index_entries_add(doc, replaced) {
            for (const index of this.indexes) {
                index_entry_check(this, index, doc, replaced);
            }
            for (const index of this.indexes) {
                index.entries.set(index_key_from(index, doc), doc);
            }
        }
        index_entries_remove(doc) {
            for (const index of this.indexes) {
                if (index.entries.get(index_key_from(index, doc)) === doc) {
                    index.entries.delete(index_key_from(index, doc));
                }
            }
        }
    }

    /* find's cursor: sort, skip, limit and project, then read with toArray, forEach, map or a for...of */
    class Cursor
    {
        constructor(docs, projection) {
            this.docs = docs;
            this.projection = projection;
            this.sort_spec = null;
            this.skip_count = 0;
            this.limit_count = 0;
            this.mappers = [];
        }
        sort(spec) {
            this.sort_spec = spec;
            return this;
        }
        skip(count) {
            this.skip_count = count;
            return this;
        }
        limit(count) {
            this.limit_count = count;
            return this;
        }
        project(projection) {
            this.projection = projection;
            return this;
        }
        map(fn) {
            this.mappers.push(fn);
            return this;
        }
        toArray() {
            let cursor = new self.mingo.Query({}).find(this.docs, this.projection || {});
            if (this.sort_spec) {
                cursor = cursor.sort(this.sort_spec);
            }
            if (this.skip_count > 0) {
                cursor = cursor.skip(this.skip_count);
            }
            if (this.limit_count > 0) {
                cursor = cursor.limit(this.limit_count);
            }
            let docs = cursor.all().map(v => value_clone(v));
            for (const mapper of this.mappers) {
                docs = docs.map(v => mapper(v));
            }
            return docs;
        }
        forEach(fn) {
            for (const doc of this.toArray()) {
                fn(doc);
            }
        }
        count() {
            return this.toArray().length;
        }
        [Symbol.iterator]() {
            return this.toArray()[Symbol.iterator]();
        }
    }

    if (typeof self.mingo === 'undefined') {
        try {
            importScripts(MINGO_URL);
        }
        catch {
            throw new Error(`MongoDB's engine, mingo, did not load from ${MINGO_URL}: the practice page needs the network for it once.`);
        }
    }
    self.ObjectId = ObjectId;

    return {db_make, observed_from_db, round_trips_of, is_db};

    function ObjectId(hex) {
        return new ObjectIdValue((typeof hex === 'string') ? hex.toLowerCase() : object_id_hex_make());
    }

    function object_id_hex_make() {
        object_id_count += 1;
        return `692a0000${object_id_count.toString(16).padStart(16, '0')}`;
    }

    /* an _id the database made itself: left out of what is compared */
    function object_id_make(state) {
        const out = new ObjectIdValue(object_id_hex_make());
        state.made_ids.add(out.hex);
        return out;
    }

    /* `db.<name>` is the collection of that name; ids count from the start again, so two runs of a case match */
    function db_make(spec) {
        object_id_count = 0;
        const state = {round_trips: 0, made_ids: new Set(), collections: new Map(), names_given: new Set(Object.keys(spec.collections || {}))};
        const target = {
            getCollection: function (name) {
                return collection_of(state, name);
            },
            getCollectionNames: function () {
                return Array.from(state.collections.keys()).sort();
            },
            getName: function () {
                return DATABASE_NAME;
            },
        };
        const out = new Proxy(target, {
            get: function (object, key) {
                if ((typeof key === 'symbol') || Object.hasOwn(object, key)) {
                    return object[key];
                }
                if ((key === 'then') || (key === 'toJSON')) {
                    return undefined;
                }
                return collection_of(state, key);
            },
        });
        state_by_db.set(out, state);
        const collections = spec.collections || {};
        const indexes = spec.indexes || {};
        for (const name of Object.keys(indexes)) {
            for (const index of indexes[name]) {
                collection_of(state, name).createIndex(index.key, {unique: index.unique, name: index.name});
            }
        }
        for (const name of Object.keys(collections)) {
            const collection = collection_of(state, name);
            for (const doc of collections[name]) {
                collection.doc_insert(doc);
            }
        }
        state.round_trips = 0;
        return out;
    }

    function collection_of(state, name) {
        if (!state.collections.has(name)) {
            state.collections.set(name, new Collection(name, state));
        }
        return state.collections.get(name);
    }

    function is_db(value) {
        return state_by_db.has(value);
    }

    function round_trips_of(db) {
        return state_by_db.get(db).round_trips;
    }

    /* the collections as `db.<name>`, their documents as find() gives them, in the order they went in, and the
       value returned when there is one; ObjectId and Date written as mongosh writes them */
    function observed_from_db(db, returned) {
        if (is_object(returned) && (typeof returned.then === 'function')) {
            throw new Error('The function returned a Promise: here, as in mongosh, each call answers at once, so write it without async and await.');
        }
        const state = state_by_db.get(db);
        const out = (returned === undefined) ? {} : {returned: value_shown(returned)};
        for (const name of Array.from(state.collections.keys()).sort()) {
            const collection = state.collections.get(name);
            if ((collection.docs.length > 0) || state.names_given.has(name)) {
                out[`db.${name}`] = collection.docs.map(v => doc_shown(v, state));
            }
        }
        return out;
    }

    function doc_shown(doc, state) {
        const out = {};
        for (const key of Object.keys(doc)) {
            if ((key === '_id') && (doc._id instanceof ObjectIdValue) && state.made_ids.has(doc._id.hex)) {
                continue;
            }
            out[key] = value_shown(doc[key]);
        }
        return out;
    }

    function value_shown(value) {
        if (value instanceof ObjectIdValue) {
            return `ObjectId('${value.hex}')`;
        }
        if (value instanceof Date) {
            return `ISODate('${value.toISOString()}')`;
        }
        if (Array.isArray(value)) {
            return value.map(value_shown);
        }
        if (is_record(value)) {
            const out = {};
            for (const key of Object.keys(value)) {
                out[key] = value_shown(value[key]);
            }
            return out;
        }
        return value;
    }

    function value_with_keys_sorted(value) {
        if (Array.isArray(value)) {
            return value.map(value_with_keys_sorted);
        }
        if (!is_record(value)) {
            return value;
        }
        const out = {};
        for (const key of Object.keys(value).sort()) {
            out[key] = value_with_keys_sorted(value[key]);
        }
        return out;
    }

    /* the upsert's new document: the filter's equality conditions, `{sku: 'A'}`, `{sku: {$eq: 'A'}}` or inside
       $and, with their dotted paths made into fields; a condition by another operator gives nothing */
    function doc_from_filter(filter) {
        const fields = {};
        filter_equalities_collect(filter, fields);
        return doc_with_id_first(fields);
    }

    function filter_equalities_collect(filter, fields) {
        for (const key of Object.keys(filter)) {
            const value = filter[key];
            if ((key === '$and') && Array.isArray(value)) {
                for (const item of value) {
                    filter_equalities_collect(item, fields);
                }
            }
            else if (key.startsWith('$') || (value instanceof RegExp)) {
                continue;
            }
            else if (is_operator_record(value)) {
                if (Object.hasOwn(value, '$eq')) {
                    path_set(fields, key, value_clone(value.$eq));
                }
            }
            else {
                path_set(fields, key, value_clone(value));
            }
        }
    }

    function path_set(doc, path, value) {
        const parts = path.split('.');
        let node = doc;
        for (const part of parts.slice(0, -1)) {
            if (!is_record(node[part])) {
                node[part] = {};
            }
            node = node[part];
        }
        node[parts[parts.length - 1]] = value;
    }

    function path_get(doc, path) {
        let node = doc;
        for (const part of path.split('.')) {
            if (!is_record(node) || !Object.hasOwn(node, part)) {
                return null;
            }
            node = node[part];
        }
        return node;
    }

    /* $setOnInsert counts only when the update inserts; mingo applies the rest */
    function doc_updated(doc, update, is_insert, array_filters) {
        let modifier = update;
        if (!Array.isArray(update)) {
            modifier = Object.assign({}, update);
            delete modifier.$setOnInsert;
            if (is_insert && update.$setOnInsert) {
                modifier.$set = Object.assign({}, update.$set, update.$setOnInsert);
            }
            if (Object.keys(modifier).length === 0) {
                return doc;
            }
        }
        const docs = [doc];
        self.mingo.updateOne(docs, {}, modifier, array_filters ? {arrayFilters: array_filters} : {});
        return docs[0];
    }

    function doc_with_id_first(doc) {
        if (doc._id === undefined) {
            return doc;
        }
        return Object.assign({_id: doc._id}, doc);
    }

    function id_unchanged_check(before, after) {
        if (!is_value_equal(before._id, after._id)) {
            throw new MongoServerError('Performing an update on the path \'_id\' would modify the immutable field \'_id\'', 66);
        }
    }

    function index_key_from(index, doc) {
        return JSON.stringify(Object.keys(index.key).map(v => value_with_keys_sorted(value_shown(path_get(doc, v)))));
    }

    function index_entry_check(collection, index, doc, replaced) {
        if (!index.unique) {
            return;
        }
        const other = index.entries.get(index_key_from(index, doc));
        if ((other !== undefined) && (other !== doc) && (other !== replaced)) {
            const fields = Object.keys(index.key).map(v => `${v}: ${text_from_value(path_get(doc, v))}`).join(', ');
            throw new MongoServerError(`E11000 duplicate key error collection: ${DATABASE_NAME}.${collection.name} index: ${index.name} dup key: { ${fields} }`, 11000);
        }
    }

    function index_shown(index) {
        if (index.unique && (index.name !== '_id_')) {
            return {v: 2, key: index.key, name: index.name, unique: true};
        }
        return {v: 2, key: index.key, name: index.name};
    }

    function text_from_value(value) {
        if (value instanceof ObjectIdValue) {
            return `ObjectId('${value.hex}')`;
        }
        return JSON.stringify(value);
    }

    function write_error_from(error, index) {
        if (!(error instanceof MongoServerError)) {
            throw error;
        }
        return {index, code: error.code, errmsg: error.message};
    }

    function update_result_from(outcome) {
        return {acknowledged: true, insertedId: outcome.upserted_id, matchedCount: outcome.matched, modifiedCount: outcome.modified, upsertedCount: (outcome.upserted_id === null) ? 0 : 1};
    }

    function filter_check(filter) {
        if (!is_record(filter)) {
            throw new MongoInvalidArgumentError('Argument "filter" must be an object');
        }
    }

    function doc_check(doc, what) {
        if (!is_record(doc)) {
            throw new MongoInvalidArgumentError(`Argument "${what}" must be an object`);
        }
    }

    /* an update is operators alone, or a pipeline: the driver refuses anything else before it sends it */
    function update_check(update) {
        if (Array.isArray(update)) {
            return;
        }
        if (!is_record(update) || (Object.keys(update).length === 0) || Object.keys(update).some(v => !v.startsWith('$'))) {
            throw new MongoInvalidArgumentError('Update document requires atomic operators');
        }
    }

    /* the server refuses an operator it does not know, and two operators on one path, or on a path and a
       field under it */
    function update_operators_check(update) {
        if (Array.isArray(update)) {
            return;
        }
        for (const operator of Object.keys(update)) {
            if (!UPDATE_OPERATORS.includes(operator)) {
                throw new MongoServerError(`Unknown modifier: ${operator}. Expected a valid update modifier or pipeline-style update specified as an array`, 9);
            }
        }
        const paths = [];
        for (const operator of Object.keys(update)) {
            if (is_record(update[operator])) {
                paths.push(...Object.keys(update[operator]));
            }
        }
        for (let i = 0, end = paths.length; i < end; ++i) {
            for (let ii = i + 1; ii < end; ++ii) {
                if (is_path_overlap(paths[i], paths[ii])) {
                    throw new MongoServerError(`Updating the path '${paths[ii]}' would create a conflict at '${paths[i]}'`, 40);
                }
            }
        }
    }

    function is_path_overlap(a, b) {
        return (a === b) || b.startsWith(`${a}.`) || a.startsWith(`${b}.`);
    }

    function replacement_check(replacement) {
        doc_check(replacement, 'replacement');
        if (Object.keys(replacement).some(v => v.startsWith('$'))) {
            throw new MongoInvalidArgumentError('Replacement document must not contain atomic operators');
        }
    }

    /* the driver checks each operation of a bulkWrite before it sends any */
    function bulk_operation_check(operation) {
        const kinds = ['insertOne', 'updateOne', 'updateMany', 'replaceOne', 'deleteOne', 'deleteMany'];
        const kind = is_record(operation) ? Object.keys(operation)[0] : undefined;
        if (!kinds.includes(kind) || !is_record(operation[kind])) {
            throw new MongoInvalidArgumentError(`Invalid operation: each one is {${kinds.join(': {…}} or {')}: {…}}`);
        }
        const spec = operation[kind];
        if (kind === 'insertOne') {
            doc_check(spec.document, 'document');
        }
        else {
            filter_check(spec.filter);
        }
        if ((kind === 'updateOne') || (kind === 'updateMany')) {
            update_check(spec.update);
        }
        if (kind === 'replaceOne') {
            replacement_check(spec.replacement);
        }
    }

    /* a copy that keeps ObjectId and Date */
    function value_clone(value) {
        if (value instanceof Date) {
            return new Date(value.getTime());
        }
        if (Array.isArray(value)) {
            return value.map(value_clone);
        }
        if (!is_record(value)) {
            return value;
        }
        const out = {};
        for (const key of Object.keys(value)) {
            out[key] = value_clone(value[key]);
        }
        return out;
    }

    /* the order of fields does not count, as in the result of a $set */
    function is_value_equal(a, b) {
        if ((a instanceof Date) || (b instanceof Date)) {
            return (a instanceof Date) && (b instanceof Date) && (a.getTime() === b.getTime());
        }
        if (Array.isArray(a) || Array.isArray(b)) {
            if (!Array.isArray(a) || !Array.isArray(b) || (a.length !== b.length)) {
                return false;
            }
            for (let i = 0, end = a.length; i < end; ++i) {
                if (!is_value_equal(a[i], b[i])) {
                    return false;
                }
            }
            return true;
        }
        if (!is_object(a) || !is_object(b)) {
            return a === b;
        }
        const keys = Object.keys(a);
        return (keys.length === Object.keys(b).length) && keys.every(v => Object.hasOwn(b, v) && is_value_equal(a[v], b[v]));
    }

    function is_operator_record(value) {
        return is_record(value) && (Object.keys(value).length > 0) && Object.keys(value).every(v => v.startsWith('$'));
    }

    /* a plain document or sub-document: not an array, an ObjectId or a Date */
    function is_record(value) {
        return is_object(value) && !Array.isArray(value) && !(value instanceof ObjectIdValue) && !(value instanceof Date);
    }

    function is_object(value) {
        return (value !== null) && (typeof value === 'object');
    }
}
