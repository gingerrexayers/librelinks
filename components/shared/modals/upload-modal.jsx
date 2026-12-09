/* eslint-disable @next/next/no-img-element */
import * as Dialog from '@radix-ui/react-dialog';
import { useState, useCallback } from 'react';
import Image from 'next/image';
import closeSVG from '@/public/close_button.svg';
import { Upload } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import { prepareProfileImage } from '@/lib/profile-image';

const UploadModal = ({ onChange, value, submit, onUploaded }) => {
  const [base64, setBase64] = useState(value);
  const [disableUpload, setDisableUpload] = useState(true);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleChange = useCallback(
    (base64) => {
      onChange(base64);
      setDisableUpload(false);
    },
    [onChange]
  );
  const handleDrop = useCallback(
    async (files) => {
      const file = files[0];
      if (!file) return;
      setPreparing(true);
      setError('');
      try {
        const data = await prepareProfileImage(file);
        setBase64(data);
        handleChange(data);
      } catch (err) {
        setError(err.message || 'Unable to prepare this image.');
      } finally {
        setPreparing(false);
      }
    },
    [handleChange]
  );

  const { getRootProps, getInputProps } = useDropzone({
    maxFiles: 1,
    disabled: preparing || saving,
    onDrop: handleDrop,
    onDropRejected: () => setError('Choose one JPEG, PNG or WebP image.'),
    accept: {
      'image/jpeg': [],
      'image/png': [],
      'image/webp': [],
    },
  });

  const handleUploadPfp = async () => {
    if (!disableUpload) {
      setSaving(true);
      setError('');
      try {
        const saved = await submit();
        if (saved === false) {
          setError(
            'The image was not saved. Your selection is still here; try again.'
          );
          return;
        }
        setDisableUpload(true);
        onUploaded?.();
      } catch (err) {
        setError(
          err.response?.status === 413
            ? 'The image is too large to upload. Try a smaller version.'
            : 'Unable to save this image. Try again.'
        );
      } finally {
        setSaving(false);
      }
    } else {
      toast.error('No file selected: Pick an image first');
      return;
    }
  };

  return (
    <>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 backdrop-blur-sm bg-gray-800 bg-opacity-50 sm:w-full" />
        <Dialog.Content
          className="contentShow z-40 fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 
                    rounded-2xl bg-white p-6 sm:p-8 lg:max-w-3xl w-[350px] sm:w-[500px] shadow-lg 
                    md:max-w-lg max-md:max-w-lg focus:outline-none"
        >
          <div className="flex flex-row justify-between items-center mb-4">
            <Dialog.Title className="text-xl text-center font-medium mb-2 sm:mb-0 sm:mr-4">
              Upload Image
            </Dialog.Title>
            <Dialog.Close className="flex flex-end justify-end">
              <div className="p-2 rounded-full flex justify-center items-center bg-gray-100 hover:bg-gray-300">
                <Image priority src={closeSVG} alt="close" />
              </div>
            </Dialog.Close>
          </div>
          <div
            {...getRootProps({
              className:
                'w-full h-[200px] flex justify-center border-2 border-dashed rounded-md p-10 my-4',
            })}
          >
            <input
              className="w-full h-[200px] "
              type="file"
              {...getInputProps()}
            />
            {base64 ? (
              <div className="flex flex-col">
                <div className="">
                  <img
                    alt="uploaded-image"
                    loading="lazy"
                    className="overflow-hidden border-2 border-blue-500 object-cover w-[100px] h-[100px] rounded-full"
                    src={base64}
                  />
                </div>
                <a
                  href="#"
                  className="text-sm text-center text-blue-900 mt-4 hover:underline"
                >
                  Change photo
                </a>
              </div>
            ) : (
              <>
                <div className="mb-4">
                  <h3 className="text-center text-slate-800 text-md font-semibold mb-2 sm:text-lg">
                    Choose files or drag and drop
                  </h3>
                  <h3 className="text-center text-slate-800">
                    (Max file size 5MB)
                  </h3>
                </div>
                <div className="my-10 absolute top-1/2 transform -translate-y-1/2 lg:my-6">
                  <Upload size={40} className="text-gray-400" />
                </div>
              </>
            )}
          </div>
          <p className="text-sm text-slate-600">
            Images resize automatically for the web.
          </p>
          {preparing && <p role="status">Preparing image…</p>}
          {error && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={disableUpload || preparing || saving}
            onClick={handleUploadPfp}
            className="inline-block w-full px-4 py-4 bg-slate-900 leading-none text-lg mt-2 text-white rounded-3xl hover:bg-slate-700"
          >
            {saving ? 'Saving image…' : 'Upload image'}{' '}
            <span role="img" aria-label="rocket">
              🚀
            </span>
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </>
  );
};

export default UploadModal;
